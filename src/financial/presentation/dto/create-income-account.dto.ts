import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';

export class CreateIncomeAccountDto {
  @ApiPropertyOptional({
    description:
      'Customer BVN. Required when Flutterwave is selected unless NIN is supplied.',
    example: '22222223883',
  })
  @IsOptional()
  @Matches(/^\d{11}$/, {
    message: 'BVN must contain exactly 11 digits',
  })
  bvn?: string;

  @ApiPropertyOptional({
    description:
      'Customer NIN. Required when Flutterwave is selected unless BVN is supplied.',
    example: '12345678901',
  })
  @IsOptional()
  @Matches(/^\d{11}$/, {
    message: 'NIN must contain exactly 11 digits',
  })
  nin?: string;
}
