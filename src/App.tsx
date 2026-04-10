/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  onAuthStateChanged, 
  User 
} from 'firebase/auth';
import { 
  collection, 
  onSnapshot, 
  doc, 
  setDoc, 
  updateDoc, 
  deleteDoc,
  query, 
  where,
  getDoc
} from 'firebase/firestore';
import { format, startOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, isWithinInterval, parseISO as dateFnsParseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { 
  Calendar as CalendarIcon, 
  MapPin, 
  Clock, 
  LogOut, 
  Plus, 
  Shield,
  FileText,
  CheckCircle2,
  AlertCircle,
  Users,
  Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast, Toaster } from 'sonner';
// @ts-ignore
import html2pdf from 'html2pdf.js';

import { auth, loginWithGoogle, logout, db } from './firebase';
import { firestoreService } from './services/firestoreService';
import { UserProfile, Point, Shift, Reservation, Participant } from './types';
import { INITIAL_POINTS, INITIAL_SHIFTS } from './constants';
import { cn } from '@/lib/utils';
import metadata from '../metadata.json';

import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './components/ui/card';
import { Calendar } from './components/ui/calendar';
import { Badge } from './components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from './components/ui/avatar';
import { Popover, PopoverContent, PopoverTrigger } from './components/ui/popover';
import { ErrorBoundary } from './components/ErrorBoundary';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [points, setPoints] = useState<Point[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date>(startOfDay(new Date()));
  const [activeTab, setActiveTab] = useState('booking');
  const [name1, setName1] = useState('');
  const [companionName, setCompanionName] = useState('');
  const [reportType, setReportType] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [versionMismatch, setVersionMismatch] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  const ADMIN_PASSWORD = "parque2026";

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const existingProfile = await firestoreService.getProfile(currentUser.uid);
          if (existingProfile) {
            setProfile(existingProfile);
          } else {
            const newProfile: UserProfile = {
              uid: currentUser.uid,
              displayName: currentUser.displayName || 'Usuário',
              email: currentUser.email || '',
              photoURL: currentUser.photoURL || '',
              role: currentUser.email === 'alissoninformacoes2025@gmail.com' ? 'admin' : 'user',
              createdAt: new Date().toISOString(),
            };
            await firestoreService.createProfile(newProfile);
            setProfile(newProfile);
          }
        } catch (error) {
          console.error("Error fetching user profile from Firestore:", error);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Real-time Listeners (Firestore)
  useEffect(() => {
    if (!user) return;

    // Version Sync Check
    const checkVersion = async () => {
      // In Firestore, we'll use a config collection
      try {
        const { firestoreService } = await import('./services/firestoreService');
        // For now, we'll skip version check or implement it via Firestore
      } catch (e) {}
    };

    checkVersion();

    const unsubscribeReservations = firestoreService.subscribeToReservations((res) => {
      setReservations(res);
    });

    const unsubscribePoints = firestoreService.subscribeToPoints((pts) => {
      setPoints(pts.length > 0 ? pts : INITIAL_POINTS);
      // If no points in Firestore, seed them (only for admin)
      if (pts.length === 0 && profile?.role === 'admin') {
        INITIAL_POINTS.forEach(p => firestoreService.createPoint(p));
      }
    });

    const unsubscribeShifts = firestoreService.subscribeToShifts((sfts) => {
      setShifts(sfts.length > 0 ? sfts : INITIAL_SHIFTS);
      // Seed shifts if empty
      if (sfts.length === 0 && profile?.role === 'admin') {
        INITIAL_SHIFTS.forEach(s => firestoreService.createShift(s));
      }
    });

    return () => {
      unsubscribeReservations();
      unsubscribePoints();
      unsubscribeShifts();
    };
  }, [user, profile?.role]);

  const handleBooking = async (pointId: string, shiftId: string) => {
    if (!profile) return;

    const dateStr = format(selectedDate, 'yyyy-MM-dd');
    const existing = reservations.find(r => r.date === dateStr && r.pointId === pointId && r.shiftId === shiftId);

    try {
      if (existing) {
        const isUserIn = existing.participants.some(p => p.uid === profile.uid || p.name === name1);
        
        if (isUserIn) {
          // Cancel own reservation
          const updatedParticipants = existing.participants.filter(p => p.uid !== profile.uid && p.name !== name1);
          if (updatedParticipants.length === 0) {
            await firestoreService.deleteReservation(existing.id);
          } else {
            await firestoreService.createReservation({
              ...existing,
              participants: updatedParticipants
            });
          }
          toast.success('Reserva cancelada!');
        } else {
          // Try to join
          if (existing.participants.length < 2) {
            const finalName1 = name1.trim() || profile.displayName;
            const newParticipant = { uid: profile.uid, name: finalName1 };
            
            const participantsToAdd = [newParticipant];
            if (companionName.trim() && existing.participants.length === 0) {
              participantsToAdd.push({ uid: `companion-${Date.now()}`, name: companionName.trim() });
            }
            
            await firestoreService.createReservation({
              ...existing,
              participants: [...existing.participants, ...participantsToAdd]
            });

            setName1('');
            setCompanionName('');
            toast.success('Reserva realizada!');
          } else {
            toast.error('Horário lotado.');
          }
        }
      } else {
        // Create new
        const id = `${dateStr}-${pointId}-${shiftId}`;
        const finalName1 = name1.trim() || profile.displayName;
        const participants: Participant[] = [{ uid: profile.uid, name: finalName1 }];
        if (companionName.trim()) {
          participants.push({ uid: `companion-${Date.now()}`, name: companionName.trim() });
        }
        
        const newRes: Reservation = {
          id,
          date: dateStr,
          pointId,
          shiftId,
          participants,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        
        await firestoreService.createReservation(newRes);
        setName1('');
        setCompanionName('');
        toast.success('Reserva realizada!');
      }
    } catch (err) {
      console.error("Firestore Error:", err);
      toast.error("Erro ao processar reserva.");
    }
  };

  const handleAdminCancel = async (resId: string) => {
    const password = prompt("Senha para cancelar:");
    if (password === ADMIN_PASSWORD || profile?.role === 'admin') {
      try {
        await firestoreService.deleteReservation(resId);
        toast.success('Reserva removida pelo administrador.');
      } catch (err) {
        console.error("Firestore Error:", err);
        toast.error("Erro ao remover reserva.");
      }
    } else {
      toast.error("Senha incorreta.");
    }
  };

  const generatePDF = (type: 'daily' | 'weekly' | 'monthly') => {
    const password = prompt("Senha do Administrador:");
    if (password !== ADMIN_PASSWORD && profile?.role !== 'admin') {
      return toast.error("Acesso negado.");
    }

    const now = new Date();
    let filteredReservations = reservations;
    let title = "Relatório de Testemunho";

    if (type === 'daily') {
      const todayStr = format(now, 'yyyy-MM-dd');
      filteredReservations = reservations.filter(r => r.date === todayStr);
      title = `Relatório Diário - ${format(now, 'dd/MM/yyyy')}`;
    } else if (type === 'weekly') {
      const start = startOfWeek(now, { weekStartsOn: 0 });
      const end = endOfWeek(now, { weekStartsOn: 0 });
      filteredReservations = reservations.filter(r => {
        const d = dateFnsParseISO(r.date);
        return isWithinInterval(d, { start, end });
      });
      title = `Relatório Semanal (${format(start, 'dd/MM')} a ${format(end, 'dd/MM')})`;
    } else if (type === 'monthly') {
      const start = startOfMonth(now);
      const end = endOfMonth(now);
      filteredReservations = reservations.filter(r => {
        const d = dateFnsParseISO(r.date);
        return isWithinInterval(d, { start, end });
      });
      title = `Relatório Mensal - ${format(now, 'MMMM/yyyy', { locale: ptBR })}`;
    }

    if (filteredReservations.length === 0) {
      return toast.error("Não existem agendamentos para o período selecionado.");
    }

    toast.info(`Gerando relatório ${type}...`);
    
    // Create a temporary element for PDF generation to avoid issues with hidden elements
    const element = document.createElement('div');
    element.className = "bg-white text-black p-10 w-[210mm]";
    element.innerHTML = `
      <div style="text-align: center; border-bottom: 2px solid black; padding-bottom: 10px; margin-bottom: 20px;">
        <h1 style="font-size: 24px; font-weight: bold; text-transform: uppercase; margin: 0;">Testemunho Público</h1>
        <p style="font-size: 18px; margin: 5px 0;">Congregação Parque Petrópolis</p>
        <p style="font-size: 14px; font-weight: bold; margin: 5px 0;">${title}</p>
      </div>
    `;

    // Group by date
    const dates = Array.from(new Set(filteredReservations.map(r => r.date))).sort();
    dates.forEach(dateStr => {
      const dateRes = filteredReservations.filter(r => r.date === dateStr);
      const dateDiv = document.createElement('div');
      dateDiv.style.marginBottom = "20px";
      dateDiv.style.pageBreakInside = "avoid";
      dateDiv.innerHTML = `<div style="background-color: #f3f4f6; padding: 5px; font-weight: bold; border: 1px solid #d1d5db; margin-bottom: 10px;">📅 DATA: ${format(parseISO(dateStr), 'dd/MM/yyyy')}</div>`;
      
      points.forEach(point => {
        const pointRes = dateRes.filter(r => r.pointId === point.id);
        if (pointRes.length > 0) {
          const pointDiv = document.createElement('div');
          pointDiv.style.marginBottom = "10px";
          pointDiv.style.marginLeft = "15px";
          pointDiv.innerHTML = `<h3 style="color: #1d4ed8; font-weight: bold; text-decoration: underline; margin-bottom: 5px;">📍 ${point.name}</h3>`;
          
          const shiftsList = document.createElement('div');
          shiftsList.style.display = "flex";
          shiftsList.style.flexDirection = "column";
          shiftsList.style.gap = "2px";
          
          shifts.forEach(shift => {
            const res = pointRes.find(r => r.shiftId === shift.id);
            if (res) {
              const shiftItem = document.createElement('div');
              shiftItem.style.fontSize = "14px";
              shiftItem.innerHTML = `• <b>${shift.startTime}-${shift.endTime}:</b> ${res.participants.map(p => p.name).join(' / ')}`;
              shiftsList.appendChild(shiftItem);
            }
          });
          pointDiv.appendChild(shiftsList);
          dateDiv.appendChild(pointDiv);
        }
      });
      element.appendChild(dateDiv);
    });

    const opt = {
      margin: 10,
      filename: `Relatorio_${type}_${format(new Date(), 'dd-MM-yyyy')}.pdf`,
      image: { type: 'jpeg' as const, quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm' as const, format: 'a4' as const, orientation: 'portrait' as const }
    };

    html2pdf().set(opt).from(element).save();
  };

  if (versionMismatch) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-[#121212] text-center">
        <AlertCircle className="w-16 h-16 text-yellow-500 mb-4" />
        <h1 className="text-2xl font-bold mb-2">Atualização Necessária</h1>
        <p className="text-gray-400 mb-6">
          Uma nova versão do sistema foi implantada para garantir a compatibilidade com o servidor.
        </p>
        <Button onClick={() => window.location.reload()} className="bg-blue-600">
          Recarregar Aplicativo
        </Button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#121212]">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full"
        />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-[#121212]">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md"
        >
          <Card className="bg-[#1a1a1a] border-gray-800 shadow-2xl text-white">
            <CardHeader className="text-center space-y-4">
              <div className="mx-auto bg-white text-black rounded p-2 text-center leading-tight w-16">
                <span className="text-[10px] uppercase font-bold text-blue-600">Agenda</span><br />
                <span className="text-2xl font-bold text-blue-600">PW</span>
              </div>
              <CardTitle className="text-2xl font-bold tracking-tight">Sistema de Testemunho</CardTitle>
              <CardDescription className="text-gray-400">Parque Petrópolis</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <p className="text-center text-gray-400 text-sm">
                Acesse o sistema para gerenciar os agendamentos de carrinhos e displays.
              </p>
              <Button 
                onClick={async () => {
                  try {
                    const result = await loginWithGoogle();
                    console.log("Login success:", result.user.email);
                  } catch (error: any) {
                    console.error("Login error details:", error);
                    let message = "Erro ao entrar com Google.";
                    
                    if (error.code === 'auth/popup-blocked') {
                      message = "O popup de login foi bloqueado pelo navegador. Por favor, permita popups para este site.";
                    } else if (error.code === 'auth/operation-not-allowed') {
                      message = "O login com Google não está ativado no Console do Firebase.";
                    } else if (error.code === 'auth/unauthorized-domain') {
                      message = "Este domínio não está autorizado no Console do Firebase.";
                    } else if (error.message) {
                      message = `Erro: ${error.message}`;
                    }
                    
                    toast.error(message, { duration: 6000 });
                  }
                }} 
                className="w-full h-12 text-lg font-bold bg-blue-600 hover:bg-blue-700 text-white border-none"
              >
                Entrar com Google
              </Button>
            </CardContent>
            <CardFooter className="flex justify-center">
              <p className="text-[10px] text-gray-600 uppercase tracking-widest">Congregação Parque Petrópolis</p>
            </CardFooter>
          </Card>
        </motion.div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#121212] text-white flex flex-col pb-24">
        <header className="sticky top-0 z-50 w-full border-b border-gray-800 bg-[#121212]/95 backdrop-blur">
          <div className="container flex h-16 items-center justify-between px-4 max-w-md mx-auto">
            <div className="flex items-center gap-3">
              <div className="bg-white text-black rounded px-1.5 py-0.5 text-center leading-tight">
                <span className="text-[8px] uppercase font-bold text-blue-600 block">Agenda</span>
                <span className="text-sm font-bold text-blue-600">PW</span>
              </div>
              <h1 className="font-bold text-sm leading-tight">Agendamento<br/>Parque Petrópolis</h1>
            </div>
            
            <div className="flex items-center gap-2">
              <span className="text-[8px] text-gray-600 font-mono">v{metadata.version}</span>
              <Avatar className="h-8 w-8 border border-gray-700">
                <AvatarImage src={profile?.photoURL} />
                <AvatarFallback className="bg-gray-800 text-xs">{profile?.displayName?.charAt(0)}</AvatarFallback>
              </Avatar>
              <Button variant="ghost" size="icon" onClick={logout} className="text-gray-400 hover:text-white">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </header>

        <main className="flex-1 container max-w-md mx-auto py-6 px-4">
          <AnimatePresence mode="wait">
            {activeTab === 'booking' ? (
              <motion.div 
                key="booking"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="space-y-6"
              >
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-gray-400 text-xs uppercase font-bold tracking-wider">Data do Agendamento</Label>
                    <Popover>
                      <PopoverTrigger
                        className={cn(
                          "w-full justify-start text-left font-normal h-12 bg-[#333] border-gray-700 text-white hover:bg-[#444] hover:text-white flex items-center px-4 rounded-md border transition-colors",
                          !selectedDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {selectedDate ? format(selectedDate, "PPP", { locale: ptBR }) : <span>Selecione uma data</span>}
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 bg-[#1a1a1a] border-gray-800" align="start">
                        <Calendar
                          mode="single"
                          selected={selectedDate}
                          onSelect={(date) => date && setSelectedDate(startOfDay(date))}
                          initialFocus
                          locale={ptBR}
                          className="bg-[#1a1a1a] text-white"
                        />
                      </PopoverContent>
                    </Popover>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label className="text-gray-400 text-xs uppercase font-bold tracking-wider">Nome 1</Label>
                      <Input 
                        placeholder="Nome do Publicador"
                        value={name1}
                        onChange={(e) => setName1(e.target.value)}
                        className="bg-[#333] border-gray-700 text-white h-10"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-gray-400 text-xs uppercase font-bold tracking-wider">Nome 2 (Opcional)</Label>
                      <Input 
                        placeholder="Acompanhante" 
                        value={companionName}
                        onChange={(e) => setCompanionName(e.target.value)}
                        className="bg-[#333] border-gray-700 text-white h-10"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-[10px] uppercase font-bold tracking-wider text-gray-400 mb-4 px-1">
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded bg-[#1b301b]/30 border border-green-900/50"></div>
                    <span>Disponível</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded bg-white/5 border border-gray-700"></div>
                    <span>Lotado</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded bg-green-600/20 border border-green-500"></div>
                    <span>Minha Reserva</span>
                  </div>
                </div>

                <div className="space-y-8">
                  {points.filter(p => p.active).map((point) => (
                    <section key={point.id} className="bg-[#1a1a1a] rounded-xl p-4 border border-gray-800 shadow-lg">
                      <h2 className="text-lg font-bold mb-4 text-gray-300 border-b border-gray-800 pb-2 flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-blue-500" />
                        {point.name}
                      </h2>
                      
                      <div className="space-y-3">
                        {shifts.filter(s => s.active).map((shift) => {
                          const dateStr = format(selectedDate, 'yyyy-MM-dd');
                          const res = reservations.find(r => r.date === dateStr && r.pointId === point.id && r.shiftId === shift.id);
                          const isUserIn = res?.participants.some(p => p.uid === user.uid);
                          const isFull = res && res.participants.length >= 2;

                          return (
                            <div 
                              key={shift.id} 
                              className={`flex justify-between items-center p-3 rounded-lg border transition-colors ${
                                isUserIn ? 'bg-green-600/20 border-green-500' : 
                                isFull ? 'bg-white/5 border-gray-700 opacity-80' : 
                                'bg-[#1b301b]/30 border-green-900/50'
                              }`}
                            >
                              <div className="flex flex-col">
                                <span className="font-mono text-sm font-bold flex items-center gap-1.5">
                                  <Clock className="w-3 h-3 text-gray-500" />
                                  {shift.startTime}-{shift.endTime}
                                </span>
                                {res && (
                                  <span className="text-[10px] text-gray-300 font-bold mt-1 uppercase tracking-tight">
                                    {res.participants.map(p => p.name).join(' e ')}
                                  </span>
                                )}
                              </div>
                              
                              <div className="flex gap-2">
                                {res && !isUserIn && (
                                  <Button 
                                    variant="ghost" 
                                    size="sm" 
                                    className="h-8 w-8 p-0 text-gray-600 hover:text-red-500"
                                    onClick={() => handleAdminCancel(res.id)}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                )}
                                <Button 
                                  size="sm" 
                                  variant="outline"
                                  className={`h-8 min-w-[85px] font-bold border-gray-700 bg-[#222] ${
                                    isUserIn ? 'text-green-500 border-green-900/50' : 
                                    isFull ? 'text-gray-600 cursor-not-allowed' : 
                                    'text-white hover:bg-gray-800'
                                  }`}
                                  disabled={!isUserIn && isFull}
                                  onClick={() => handleBooking(point.id, shift.id)}
                                >
                                  {isUserIn ? 'X' : isFull ? 'Lotado' : 'Reservar'}
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div 
                key="reports"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                className="space-y-6 text-center"
              >
                <h1 className="text-2xl font-bold mb-6">Central de Relatórios</h1>
                
                <div className="grid grid-cols-1 gap-4">
                  <Card className="bg-[#1a1a1a] border-gray-800 text-white">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg">Relatório Diário</CardTitle>
                      <CardDescription className="text-gray-400">Agendamentos de hoje</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Button 
                        onClick={() => generatePDF('daily')} 
                        className="w-full h-12 bg-blue-700 hover:bg-blue-600 font-bold flex items-center justify-center gap-2"
                      >
                        <FileText className="w-5 h-5" />
                        Gerar PDF Diário
                      </Button>
                    </CardContent>
                  </Card>

                  <Card className="bg-[#1a1a1a] border-gray-800 text-white">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg">Relatório Semanal</CardTitle>
                      <CardDescription className="text-gray-400">Agendamentos desta semana</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Button 
                        onClick={() => generatePDF('weekly')} 
                        className="w-full h-12 bg-green-700 hover:bg-green-600 font-bold flex items-center justify-center gap-2"
                      >
                        <FileText className="w-5 h-5" />
                        Gerar PDF Semanal
                      </Button>
                    </CardContent>
                  </Card>

                  <Card className="bg-[#1a1a1a] border-gray-800 text-white">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg">Relatório Mensal</CardTitle>
                      <CardDescription className="text-gray-400">Agendamentos deste mês</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Button 
                        onClick={() => generatePDF('monthly')} 
                        className="w-full h-12 bg-purple-700 hover:bg-purple-600 font-bold flex items-center justify-center gap-2"
                      >
                        <FileText className="w-5 h-5" />
                        Gerar PDF Mensal
                      </Button>
                    </CardContent>
                  </Card>
                </div>

                <p className="text-xs text-yellow-500 px-4">
                  Nota: Os relatórios são organizados por data e local para facilitar a postagem.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Hidden PDF Content */}
        <div style={{ position: 'absolute', left: '-9999px', top: 0 }}>
          <div ref={reportRef} className="bg-white text-black p-10 w-[210mm]">
            <div className="text-center border-b-2 border-black pb-4 mb-6">
              <h1 className="text-2xl font-bold uppercase">Testemunho Público</h1>
              <p className="text-lg">Congregação Parque Petrópolis</p>
            </div>

            {/* Group reservations by date */}
            {Array.from(new Set(reservations.map(r => r.date))).sort().map(dateStr => {
              const dateReservations = reservations.filter(r => r.date === dateStr);
              return (
                <div key={dateStr} className="mb-8 break-inside-avoid">
                  <div className="bg-gray-100 p-2 font-bold border border-gray-300 mb-4">
                    📅 DATA: {format(parseISO(dateStr), 'dd/MM/yyyy')}
                  </div>
                  
                  {points.map(point => {
                    const pointReservations = dateReservations.filter(r => r.pointId === point.id);
                    if (pointReservations.length === 0) return null;

                    return (
                      <div key={point.id} className="mb-4 ml-4">
                        <h3 className="text-blue-700 font-bold underline mb-2">📍 {point.name}</h3>
                        <div className="space-y-1">
                          {shifts.map(shift => {
                            const res = pointReservations.find(r => r.shiftId === shift.id);
                            if (!res) return null;
                            return (
                              <div key={shift.id} className="text-sm">
                                • <b>{shift.startTime}-{shift.endTime}:</b> {res.participants.map(p => p.name).join(' / ')}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        <nav className="fixed bottom-0 left-0 right-0 bg-black border-t border-gray-800 flex justify-around p-4 z-50">
          <button 
            onClick={() => setActiveTab('booking')} 
            className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'booking' ? 'text-blue-500 font-bold' : 'text-gray-500'}`}
          >
            <CalendarIcon className="w-5 h-5" />
            <span className="text-[10px] uppercase tracking-tighter">Agendamento</span>
            {activeTab === 'booking' && <motion.div layoutId="nav" className="absolute -top-4 w-12 h-0.5 bg-blue-500" />}
          </button>
          <button 
            onClick={() => setActiveTab('reports')} 
            className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'reports' ? 'text-blue-500 font-bold' : 'text-gray-500'}`}
          >
            <FileText className="w-5 h-5" />
            <span className="text-[10px] uppercase tracking-tighter">Relatórios</span>
            {activeTab === 'reports' && <motion.div layoutId="nav" className="absolute -top-4 w-12 h-0.5 bg-blue-500" />}
          </button>
        </nav>

        <Toaster theme="dark" position="top-center" />
      </div>
    </ErrorBoundary>
  );
}

function parseISO(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}
