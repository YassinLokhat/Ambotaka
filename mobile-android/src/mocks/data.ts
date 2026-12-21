export type Place = {
  name: string;
  subtitle: string;
  recent?: boolean;
};

export const places: Place[] = [
  { name: "Analakely", subtitle: "Antananarivo", recent: true },
  { name: "Ivandry", subtitle: "Antananarivo", recent: true },
  { name: "Lac Anosy", subtitle: "Antananarivo, Madagascar", recent: true },
  { name: "Quartier d’Anosy", subtitle: "Antananarivo, Madagascar" },
  { name: "Jardin d’Anosy", subtitle: "Antananarivo, Madagascar" },
];

export type RouteOption = {
  minutes: number;
  kilometers: string;
  name: string;
  traffic: string;
  badge?: string;
};

export const routes: RouteOption[] = [
  {
    minutes: 24,
    kilometers: "8,2",
    name: "Via avenue de l’Indépendance",
    traffic: "Trafic modéré · 1 incident · à l’instant",
    badge: "RECOMMANDÉ",
  },
  {
    minutes: 29,
    kilometers: "6,9",
    name: "Via Ampefiloha",
    traffic: "Trafic dense · 3 incidents",
    badge: "PLUS COURT",
  },
  {
    minutes: 32,
    kilometers: "9,1",
    name: "Via Ikonaka",
    traffic: "Trafic fluide · aucun incident",
  },
];

export type Trip = {
  id: string;
  from: string;
  to: string;
  date: string;
  dateLong: string;
  status: "Terminé" | "Annulé" | "Expiré";
  minutes: number;
  kilometers: string | null;
  departure: string;
  arrival: string;
  recent: boolean;
};

export const trips: Trip[] = [
  {
    id: "t1",
    from: "Gare de Soarano",
    to: "Lac Anosy",
    date: "Aujourd’hui · 08:35",
    dateLong: "Aujourd’hui à 08:35",
    status: "Terminé",
    minutes: 24,
    kilometers: "8,2",
    departure: "08:35",
    arrival: "08:59",
    recent: true,
  },
  {
    id: "t2",
    from: "Analakely",
    to: "Ankorondrano",
    date: "Hier · 17:10",
    dateLong: "Hier à 17:10",
    status: "Terminé",
    minutes: 31,
    kilometers: "6,4",
    departure: "17:10",
    arrival: "17:41",
    recent: true,
  },
  {
    id: "t3",
    from: "Isoraka",
    to: "Ambohijatovo",
    date: "Lundi · 12:20",
    dateLong: "Lundi à 12:20",
    status: "Annulé",
    minutes: 11,
    kilometers: "2,1",
    departure: "12:20",
    arrival: "12:31",
    recent: true,
  },
  {
    id: "t4",
    from: "Trajet",
    to: "Destination non conservée",
    date: "8 juin · 07:42",
    dateLong: "8 juin à 07:42",
    status: "Expiré",
    minutes: 12,
    kilometers: null,
    departure: "07:42",
    arrival: "07:54",
    recent: false,
  },
];

export type Incident = {
  id: string;
  title: string;
  category: "Accident" | "Danger" | "Travaux" | "Embouteillage";
  place: string;
  severity: "Faible" | "Modérée" | "Élevée" | null;
  minutes: number;
  kilometers: number;
  description?: string;
  updated: string;
};

export const incidents: Incident[] = [
  {
    id: "accident",
    title: "Accident",
    category: "Accident",
    place: "Avenue de l’Indépendance",
    severity: "Élevée",
    minutes: 8,
    kilometers: 0.8,
    description: "Deux voies ralenties près de la gare de Soarano.",
    updated: "Aujourd’hui · 09:38",
  },
  {
    id: "travaux",
    title: "Travaux",
    category: "Travaux",
    place: "Rue Rainandriamampandry",
    severity: "Modérée",
    minutes: 18,
    kilometers: 1.4,
    description: "Chaussée rétrécie, circulation alternée sur une voie.",
    updated: "Aujourd’hui · 09:36",
  },
  {
    id: "danger",
    title: "Danger sur la route",
    category: "Danger",
    place: "Tunnel d’Ambanidia",
    severity: null,
    minutes: 24,
    kilometers: 2.1,
    updated: "Non disponible",
  },
  {
    id: "embouteillage",
    title: "Embouteillage",
    category: "Embouteillage",
    place: "Rond-point d’Ankorondrano",
    severity: "Faible",
    minutes: 28,
    kilometers: 3.6,
    description: "Circulation dense dans les deux sens.",
    updated: "Aujourd’hui · 09:30",
  },
];
