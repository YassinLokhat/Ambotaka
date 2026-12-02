import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsNumber, IsString, Max, MaxLength, Min, ValidateNested,
} from 'class-validator';

export class RoutePointDto {
  @IsNumber() @Min(-180) @Max(180) lon: number;
  @IsNumber() @Min(-90) @Max(90) lat: number;
}

export class RouteTrafficPathDto {
  @IsString() @MaxLength(100) id: string;
  @IsNumber() @Min(1) @Max(1_000_000) distanceMeters: number;
  @IsNumber() @Min(1) @Max(86_400) durationSeconds: number;
  @IsArray() @ArrayMinSize(2) @ArrayMaxSize(1000)
  @ValidateNested({ each: true }) @Type(() => RoutePointDto)
  coordinates: RoutePointDto[];
}

export class RouteTrafficPreviewDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(3)
  @ValidateNested({ each: true }) @Type(() => RouteTrafficPathDto)
  routes: RouteTrafficPathDto[];
}
