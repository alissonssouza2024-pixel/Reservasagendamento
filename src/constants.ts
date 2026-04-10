import { Point, Shift } from './types';

export const INITIAL_POINTS: Point[] = [
  { id: '00000000-0000-0000-0000-000000000001', name: "Carrinho (Genaro)", description: '', active: true },
  { id: '00000000-0000-0000-0000-000000000002', name: "Carrinho (Bosque)", description: '', active: true },
  { id: '00000000-0000-0000-0000-000000000003', name: "Carrinho (Nova Dias D'Ávila)", description: '', active: true },
  { id: '00000000-0000-0000-0000-000000000004', name: "Display (Genaro)", description: '', active: true },
  { id: '00000000-0000-0000-0000-000000000005', name: "Display (Nova Dias D'Ávila)", description: '', active: true },
];

export const INITIAL_SHIFTS: Shift[] = [
  { id: '00000000-0000-0000-0000-000000000011', startTime: '06:00', endTime: '08:00', active: true },
  { id: '00000000-0000-0000-0000-000000000012', startTime: '08:00', endTime: '10:00', active: true },
  { id: '00000000-0000-0000-0000-000000000013', startTime: '10:00', endTime: '12:00', active: true },
  { id: '00000000-0000-0000-0000-000000000014', startTime: '14:00', endTime: '16:00', active: true },
  { id: '00000000-0000-0000-0000-000000000015', startTime: '16:00', endTime: '18:00', active: true },
  { id: '00000000-0000-0000-0000-000000000016', startTime: '18:00', endTime: '20:00', active: true },
];
