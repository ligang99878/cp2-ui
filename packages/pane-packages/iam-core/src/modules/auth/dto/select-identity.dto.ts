import { IsString, IsUUID } from 'class-validator';

export class SelectIdentityDto {
  @IsUUID()
  membershipId!: string;

  @IsString()
  preAuthToken!: string;
}
