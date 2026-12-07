export type SpotId =
  | 'spot-sunmesse'
  | 'spot-udo-shrine'
  | 'spot-obi-castle'
  | 'spot-ocean-kayak'
  | 'spot-aburatsu-bar'
  | 'spot-nango-onsen'
  | 'spot-katsuo-aburi'
  | 'spot-stargazing-tour'
  | 'spot-michi-nango'
  | 'spot-inohae-valley'
  | 'spot-horikawa-canal'
  | 'spot-carp-road'
  | 'spot-carp-station'
  | 'spot-hotel-kitago'
  | 'spot-minami-strawberry'
  | 'spot-odotsu-beach'
  | 'spot-marine-viewer-nango';

export interface FullSpotTranslation {
  name: string;
  categoryLabel: string;
  area: string;
  description: string;
  daytimeHighlight: string;
  nighttimeHighlight: string;
  hours: string;
  nightHours?: string;
  tags: string[];
  reservationOptions?: string[];
  slideSubTitle: string;
  slideTag: string;
}

export type SpotTranslationMap = Record<SpotId, FullSpotTranslation>;
