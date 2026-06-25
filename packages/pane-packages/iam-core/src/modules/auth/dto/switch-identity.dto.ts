import { IsUUID } from 'class-validator';

export class SwitchIdentityDto {
  @IsUUID()
  membershipId!: string;
}
