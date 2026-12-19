import { F, TYPE, TYPE_FIT } from '../theme';
import { buttonLabelLayout } from './buttonLabel';

test('la jerarquía usa las dos familias reales y no simula pesos', () => {
  expect(TYPE.display.fontSize).toBeGreaterThan(TYPE.screenTitle.fontSize);
  expect(TYPE.screenTitle.fontSize).toBeGreaterThan(TYPE.modalTitle.fontSize);
  expect(TYPE.modalTitle.fontSize).toBeGreaterThan(TYPE.sectionTitle.fontSize);
  expect(TYPE.sectionTitle.fontFamily).toBe(F.title);
  expect(TYPE.body.fontFamily).toBe(F.text);
  expect(TYPE.readingEmphasis.fontFamily).toBe(F.rulesBold);
  expect(TYPE.bodyStrong.fontFamily).toBe(F.textBold);
  expect(TYPE.narrativeItalic.fontFamily).toBe(F.italic);
  for (const style of Object.values(TYPE)) {
    if ('fontFamily' in style) {
      expect(Object.values(F)).toContain(style.fontFamily);
      expect(style).not.toHaveProperty('fontWeight');
      expect(style).not.toHaveProperty('fontStyle');
    }
    if ('fontSize' in style) expect(style.lineHeight).toBeGreaterThanOrEqual(style.fontSize);
  }
});

test.each(['HABILIDADES', 'ESCONDERSE'])('%s conserva el ajuste compacto', label => {
  const layout = buttonLabelLayout(label, 158 - 68, TYPE_FIT.combatButtonCompact);
  expect(layout.lines.join('')).toBe(label);
  expect(layout.lines.length).toBeLessThanOrEqual(2);
  expect(layout.fontSize).toBeGreaterThanOrEqual(10);
});

test('los rótulos tácticos y los números de daño conservan la familia de títulos', () => {
  for (const style of [TYPE.divider, TYPE.dividerCompact, TYPE.microTitle, TYPE.damageNumber, TYPE.cardMiss, TYPE.cardNote, TYPE.floatingNumber]) {
    expect(style.fontFamily).toBe(F.title);
  }
  expect(TYPE.hudLog.fontFamily).toBe(F.rules);
});
