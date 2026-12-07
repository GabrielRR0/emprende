import { DEFAULT_THEME } from '@app/shared';
import { completeTheme, mergeTheme } from '../utils/site-mapper';

describe('completeTheme', () => {
  it('un tema guardado solo con la animacion recupera color, acento y fuente', () => {
    expect(completeTheme({ transition: 'slide' })).toEqual({ ...DEFAULT_THEME, transition: 'slide' });
  });

  it('lo guardado manda sobre los valores por defecto', () => {
    expect(completeTheme({ primary: '#a8754a', accent: '#7e5319', font: 'serif' })).toEqual({ primary: '#a8754a', accent: '#7e5319', font: 'serif' });
  });
});

describe('mergeTheme', () => {
  const stored = { primary: '#d9bc9b', accent: '#7e5319', font: 'serif', transition: 'slide' };

  it('un cambio solo de modo conserva color, acento, fuente y animacion', () => {
    expect(mergeTheme(stored, { mode: 'light' })).toEqual({ ...stored, mode: 'light' });
  });

  it('los campos undefined del DTO (clase validada) no pisan lo guardado', () => {
    class ThemeDto {
      primary?: string = undefined;
      accent?: string = undefined;
      mode?: 'both' | 'light' | 'dark' = undefined;
    }
    const dto = Object.assign(new ThemeDto(), { mode: 'dark' as const });
    expect(mergeTheme(stored, dto)).toEqual({ ...stored, mode: 'dark' });
  });

  it('el color que si viene reemplaza al guardado', () => {
    expect(mergeTheme(stored, { primary: '#112233' })).toMatchObject({ primary: '#112233', transition: 'slide' });
  });
});
