export class AuthResponseDto {
  accessToken: string;
  refreshToken: string;

  user: {
    id: string;
    username: string;
    displayName: string;
    email: string | null;
    phoneNumber: string | null;
    avatarUrl: string | null;
  };
}