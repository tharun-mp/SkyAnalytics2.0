export type FlightStatus = 'Completed' | 'Delayed' | 'Cancelled';

export interface Flight {
  flightId: string;
  airline: string;
  flightNumber: string;
  sourceAirport: string;
  destinationAirport: string;
  departureDate: string; // ISO date YYYY-MM-DD
  departureTime: string; // HH:MM (24h)
  arrivalTime: string; // HH:MM (24h)
  departureDelay: number; // minutes
  arrivalDelay: number; // minutes
  flightDuration: number; // minutes
  distance: number; // miles
  flightStatus: FlightStatus;
  cancellationReason: string;
}

export const AIRLINES = [
  'SkyJet Airways',
  'Oceanic Air',
  'Pinnacle Air',
  'Crestline Airlines',
  'Meridian Air',
  'Aurora Airlines',
  'VistaJet Express',
  'Summit Airways',
] as const;

export const AIRPORTS = [
  { code: 'JFK', city: 'New York' },
  { code: 'LAX', city: 'Los Angeles' },
  { code: 'ORD', city: 'Chicago' },
  { code: 'ATL', city: 'Atlanta' },
  { code: 'DFW', city: 'Dallas' },
  { code: 'DEN', city: 'Denver' },
  { code: 'SFO', city: 'San Francisco' },
  { code: 'SEA', city: 'Seattle' },
  { code: 'MIA', city: 'Miami' },
  { code: 'BOS', city: 'Boston' },
  { code: 'PHX', city: 'Phoenix' },
  { code: 'IAH', city: 'Houston' },
] as const;

export const CANCELLATION_REASONS = [
  'Weather',
  'Technical Issue',
  'Air Traffic Control',
  'Crew Shortage',
  'Security',
] as const;

export const AIRLINE_CODES: Record<string, string> = {
  'SkyJet Airways': 'SJ',
  'Oceanic Air': 'OA',
  'Pinnacle Air': 'PA',
  'Crestline Airlines': 'CA',
  'Meridian Air': 'MA',
  'Aurora Airlines': 'AA',
  'VistaJet Express': 'VJ',
  'Summit Airways': 'SA',
};
