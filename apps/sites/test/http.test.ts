import { describe, expect, it } from 'vitest';
import { frameOriginFor, originOf, withCspExtra } from '../src/lib/http';

describe('CSP de las respuestas', () => {
  it('agrega frame-ancestors al CSP de Astro sin pisar sus hashes', () => {
    expect(withCspExtra("default-src 'self'; script-src 'self' 'sha256-abc';")).toBe("default-src 'self'; script-src 'self' 'sha256-abc'; frame-ancestors 'none'");
  });
  it('suma el origen de las fotos a img-src y a nada mas', () => {
    const csp = withCspExtra("default-src 'self'; img-src 'self' data:; font-src 'self'", 'https://img.mitienda.com');
    expect(csp).toContain("img-src 'self' data: https://img.mitienda.com;");
    expect(csp).not.toContain("default-src 'self' https://img");
    expect(withCspExtra("img-src 'self'", null)).toBe("img-src 'self'; frame-ancestors 'none'");
  });
  it('originOf da solo el origen y null si no es una URL', () => expect([originOf('https://cdn.x.com/uploads/media'), originOf('nada'), originOf(null)]).toEqual(['https://cdn.x.com', null, null]));
  it('sin CSP previo queda solo frame-ancestors', () => expect(withCspExtra(null)).toBe("frame-ancestors 'none'"));

  describe('quien puede enmarcar una pagina', () => {
    it('solo el panel puede enmarcar la vista previa de plantillas', () => {
      expect(frameOriginFor('/preview/productos-regalos', true, 'http://localhost:5173')).toBe('http://localhost:5173');
      expect(withCspExtra("img-src 'self'", null, 'http://localhost:5173')).toBe("img-src 'self'; frame-ancestors http://localhost:5173");
    });

    it('un sitio de cliente nunca se enmarca, ni con el panel configurado', () => {
      expect(frameOriginFor('/', true, 'http://localhost:5173')).toBeNull();
      expect(frameOriginFor('/productos', true, 'http://localhost:5173')).toBeNull();
      expect(frameOriginFor('/preview', true, 'http://localhost:5173')).toBeNull();
      expect(frameOriginFor('/previews/x', true, 'http://localhost:5173')).toBeNull();
    });

    it('la vista previa del editor (/preview-draft/<id>) tambien se enmarca, solo para el panel', () => {
      expect(frameOriginFor('/preview-draft/abc123/en', true, 'http://localhost:5173')).toBe('http://localhost:5173');
      expect(frameOriginFor('/preview-draft', true, 'http://localhost:5173')).toBeNull();
      expect(frameOriginFor('/preview-draft/x', false, 'https://app.mitienda.com')).toBeNull();
    });

    it('sin SITES_PREVIEW (produccion) nada se enmarca', () => {
      expect(frameOriginFor('/preview/productos-regalos', false, 'https://app.mitienda.com')).toBeNull();
    });
  });
});
