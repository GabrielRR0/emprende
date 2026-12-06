import { applyDecorators, BadRequestException, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { limitPerMinute, RATE_LIMITS } from '@/common/security/rate-limits';
import { ImagesSupport } from '@/support/images';

const IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Subida de UNA imagen (campo "file"): limite de uso propio (sharp cuesta CPU), multer en memoria y tope de tamano.
 * El tipo que declara el navegador solo filtra lo obvio: el contenido real lo revisan los bytes magicos y sharp.
 * `fields` = cuantos campos de texto acompanan al archivo (0 en el panel; los del reporte de pago en la tienda).
 */
export const UploadImage = (fields = 0) =>
  applyDecorators(
    Throttle(limitPerMinute(RATE_LIMITS.upload)),
    ApiConsumes('multipart/form-data'),
    ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } }),
    UseInterceptors(
      FileInterceptor('file', {
        limits: { fileSize: ImagesSupport.MAX_BYTES, files: 1, fields, parts: fields + 1, fieldSize: 2000 },
        fileFilter: (_req, file, cb) =>
          IMAGE_MIME.includes(file.mimetype) ? cb(null, true) : cb(new BadRequestException('Sube una imagen JPG, PNG o WebP'), false),
      }),
    ),
  );
