import type { Group, Preset, Token, Words } from '../../../core/manifest';
import type { ChatPreset } from '../../../core/api/types';
import { PRESETS, PRESET_NAMES } from '../widget/theme/presets';
import type { ThemeToken } from '../widget/theme/tokens';
import { DEFAULTS, THEME_TOKENS, kebab } from '../widget/theme/tokens';
import { say } from '../../../core/manifest';

export const TOKEN_GROUPS: Group[] = [
  { id: 'colors', name: say('Colors', 'Renkler') },
  { id: 'header', name: say('Header and button', 'Üst bölüm ve düğme') },
  { id: 'messages', name: say('Messages', 'Mesajlar') },
  { id: 'type', name: say('Type', 'Yazı tipi') },
  { id: 'shape', name: say('Shape and size', 'Biçim ve ölçü') },
  { id: 'depth', name: say('Depth and movement', 'Derinlik ve hareket') },
];

const TOKENS: Record<ThemeToken, [Token['kind'], string, Words]> = {
  accent: ['color', 'colors', say('Main color', 'Ana renk')],
  accentText: ['color', 'colors', say('Text on the main color', 'Ana rengin üstündeki yazı')],
  background: ['color', 'colors', say('Background', 'Arka plan')],
  canvas: ['paint', 'colors', say('Behind the messages', 'Mesajların arkası')],
  text: ['color', 'colors', say('Text', 'Yazı')],
  muted: ['color', 'colors', say('Quieter text', 'Soluk yazı')],
  border: ['color', 'colors', say('Lines', 'Çizgiler')],
  surface: ['color', 'colors', say('Fields', 'Alanlar')],
  raised: ['color', 'colors', say('What lies on top', 'Üstte duranlar')],
  header: ['paint', 'header', say('Header', 'Üst bölüm')],
  headerText: ['color', 'header', say('Text on the header', 'Üst bölümdeki yazı')],
  headerEye: ['color', 'header', say('Eyes on the header', 'Üst bölümdeki gözler')],
  launcher: ['paint', 'header', say('Button', 'Düğme')],
  launcherText: ['color', 'header', say('Icon on the button', 'Düğmedeki simge')],
  eye: ['color', 'header', say('Eyes on the button', 'Düğmedeki gözler')],
  botBubble: ['paint', 'messages', say('Messages of the bot', 'Botun mesajı')],
  botText: ['color', 'messages', say('Text of the bot', 'Botun yazısı')],
  userBubble: ['paint', 'messages', say('Messages of the visitor', 'Ziyaretçinin mesajı')],
  userText: ['color', 'messages', say('Text of the visitor', 'Ziyaretçinin yazısı')],
  teamBubble: ['paint', 'messages', say('Messages of the team', 'Ekibin mesajı')],
  teamText: ['color', 'messages', say('Text of the team', 'Ekibin yazısı')],
  link: ['color', 'messages', say('Links', 'Bağlantılar')],
  code: ['color', 'messages', say('Behind code', 'Kodun arkası')],
  codeText: ['color', 'messages', say('Code', 'Kod')],
  positive: ['color', 'colors', say('Good news', 'Olumlu')],
  danger: ['color', 'colors', say('Problems', 'Sorun')],
  focus: ['color', 'colors', say('Ring of the keyboard', 'Klavye çerçevesi')],
  backdrop: ['color', 'depth', say('What dims the page', 'Sayfayı karartan örtü')],
  font: ['font', 'type', say('Font', 'Yazı tipi')],
  fontHeading: ['font', 'type', say('Font of headings', 'Başlık yazı tipi')],
  fontMono: ['font', 'type', say('Font of code', 'Kod yazı tipi')],
  fontSize: ['size', 'type', say('Size of the text', 'Yazı boyutu')],
  lineHeight: ['number', 'type', say('Space between lines', 'Satır aralığı')],
  headingWeight: ['number', 'type', say('Weight of headings', 'Başlık kalınlığı')],
  letterSpacing: ['size', 'type', say('Space between letters', 'Harf aralığı')],
  radius: ['size', 'shape', say('Corners of the window', 'Pencere köşeleri')],
  radiusBubble: ['size', 'shape', say('Corners of messages', 'Mesaj köşeleri')],
  radiusControl: ['size', 'shape', say('Corners of fields and buttons', 'Alan ve düğme köşeleri')],
  radiusLauncher: ['size', 'shape', say('Corners of the button', 'Açma düğmesinin köşeleri')],
  radiusEye: ['size', 'shape', say('Corners of the eyes', 'Gözlerin köşeleri')],
  borderWidth: ['size', 'shape', say('Thickness of lines', 'Çizgi kalınlığı')],
  width: ['size', 'shape', say('Width', 'Genişlik')],
  height: ['size', 'shape', say('Height', 'Yükseklik')],
  widthLarge: ['size', 'shape', say('Width when enlarged', 'Büyütülünce genişlik')],
  heightLarge: ['size', 'shape', say('Height when enlarged', 'Büyütülünce yükseklik')],
  launcherSize: ['size', 'shape', say('Size of the button', 'Düğme boyutu')],
  offset: ['size', 'shape', say('Distance from the edge', 'Kenara uzaklık')],
  gap: ['size', 'shape', say('Space between things', 'Öğeler arası boşluk')],
  shadow: ['text', 'depth', say('Shadow of the window', 'Pencere gölgesi')],
  launcherShadow: ['text', 'depth', say('Shadow of the button', 'Düğme gölgesi')],
  blur: ['size', 'depth', say('Blur of the page behind', 'Arkadaki sayfanın bulanıklığı')],
  pattern: ['paint', 'depth', say('Pattern', 'Desen')],
  speed: ['number', 'depth', say('Length of movements', 'Hareketlerin süresi')],
  ease: ['text', 'depth', say('Curve of movements', 'Hareket eğrisi')],
  layer: ['number', 'depth', say('Layer (z-index)', 'Katman (z-index)')],
};

const ON_THE_BUTTON: readonly ThemeToken[] = ['launcher', 'launcherText', 'eye', 'radiusLauncher', 'launcherSize', 'launcherShadow'];
const EVERYWHERE: readonly ThemeToken[] = ['accent', 'accentText', 'radiusEye', 'offset', 'layer', 'speed', 'ease'];

export const tokens = (): Token[] =>
  THEME_TOKENS.map((name) => {
    const [kind, group, label] = TOKENS[name];
    const seen = ON_THE_BUTTON.includes(name) ? 'closed' : EVERYWHERE.includes(name) ? undefined : 'open';
    return { name, variable: `--wz-${kebab(name)}`, kind, group, label, fallback: DEFAULTS[name], ...(seen ? { seen } : {}) };
  });

const PRESET_LABELS: Record<ChatPreset, Words> = {
  aurora: say('Aurora', 'Aurora'),
  classic: say('Classic', 'Klasik'),
  minimal: say('Minimal', 'Sade'),
  midnight: say('Midnight', 'Gece'),
  paper: say('Paper', 'Kâğıt'),
  glass: say('Glass', 'Cam'),
  candy: say('Candy', 'Şeker'),
  forest: say('Forest', 'Orman'),
  sunset: say('Sunset', 'Gün batımı'),
  terminal: say('Terminal', 'Terminal'),
  brutal: say('Brutal', 'Brutal'),
  contrast: say('High contrast', 'Yüksek kontrast'),
};

export const presets = (): Preset[] =>
  PRESET_NAMES.map((value) => {
    const { launcher, shape, light, dark } = PRESETS[value];
    return { value, label: PRESET_LABELS[value], launcher, shape: { ...shape }, light: { ...light }, dark: { ...dark } };
  });
