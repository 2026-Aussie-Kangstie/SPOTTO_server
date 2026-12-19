import { IsIn } from 'class-validator';

export const STATE_CODES = ['ACT', 'NSW', 'NT', 'QLD', 'SA', 'TAS', 'VIC', 'WA'];

export class LocationsQueryDto {
  @IsIn(STATE_CODES)
  state: string;
}