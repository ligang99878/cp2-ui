import { IsArray, IsUUID } from 'class-validator';

export class SetPlatformRolesDto {
  @IsArray()
  @IsUUID('4', { each: true })
  roleIds!: string[];
}
