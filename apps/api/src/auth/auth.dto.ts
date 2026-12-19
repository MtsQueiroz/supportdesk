import { IsEmail, IsString, Length, MaxLength } from 'class-validator';
import { Trim } from '../common/request.dto';

export class LoginDto {
  @Trim()
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @Length(1, 128)
  password!: string;
}

export class RegisterDto extends LoginDto {
  @Trim()
  @IsString()
  @Length(2, 100)
  name!: string;

  @IsString()
  @Length(12, 128)
  declare password: string;
}
