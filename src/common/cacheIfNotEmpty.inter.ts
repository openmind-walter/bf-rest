import {
    ExecutionContext,
    Injectable,
    NestInterceptor
  } from '@nestjs/common';
  import { Observable, of } from 'rxjs';
  import { tap } from 'rxjs/operators';
import { ApiResponseDto } from './api.response.dto';
  
  // Custom interceptor to prevent caching of empty responses
  @Injectable()
  export class CacheIfNotEmptyInterceptor implements NestInterceptor {
    intercept(context: ExecutionContext, next: any): Observable<any> {
      return next.handle().pipe(
        tap((response:ApiResponseDto) => {
          if (response?.data && Object.keys(response?.data).length > 0 ) {
            return;
          } else {
            const req = context.switchToHttp().getRequest();
            context.switchToHttp().getResponse().set('Cache-Control', 'no-store');
          }
        }),
      );
    }
  }
  
 
  