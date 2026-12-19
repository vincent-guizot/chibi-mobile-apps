/** Durasi gaya `ms` ("15m", "1h") yang diterima @nestjs/jwt. */
export type StringValue = `${number}${'s' | 'm' | 'h' | 'd'}` | `${number}`;
