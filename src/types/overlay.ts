export type AspectRatio = '3:4' | '9:16' | '4:5' | '1:1';

export type ResolutionPreset = 'standard' | '4k';

export type TextAlign = 'left' | 'center' | 'right';

export type LayerId =
  | 'serial'
  | 'date'
  | 'subtitle'
  | 'title'
  | 'gym'
  | 'divider'
  | 'grades'
  | 'gradient';

export type DraggableLayerId = Exclude<LayerId, 'gradient'>;

export interface TextLayerStyle {
  visible: boolean;
  x: number; // 0..1 normalized to canvas width
  y: number; // 0..1 normalized to canvas height
  fontFamily: string;
  fontSize: number; // px relative to 1440px base width
  fontWeight: number;
  color: string;
  align: TextAlign;
  backgroundColor: string;
  backgroundOpacity: number; // 0..1
  borderRadius: number; // px relative to 1440px base width
  paddingX: number; // px relative to 1440px base width
  paddingY: number; // px relative to 1440px base width
  letterSpacing: number; // px relative to 1440px base width
  lineHeight: number; // multiplier e.g. 1.25
  textShadow: boolean;
}

export interface DividerLayerStyle {
  visible: boolean;
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
  width: number; // 0..1 normalized to canvas width
  thickness: number; // px relative to 1440px base width
  color: string;
  opacity: number; // 0..1
  align: TextAlign;
}

export interface GradeItem {
  id: string;
  label: string;
  color: string;
  count: number;
  failCount?: number;
  textColor: string;
}

export type GradeCountPosition = 'inside' | 'right' | 'below';

export interface GradesLayerStyle {
  visible: boolean;
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
  align: TextAlign;
  circleSize: number; // px relative to 1440px base width
  gap: number; // px relative to 1440px base width
  fontSize: number; // px relative to 1440px base width
  fontWeight: number;
  fontFamily: string;
  countColor: string;
  showZero: boolean;
  countPosition: GradeCountPosition;
  unitText: string; // e.g. '', '개', '×'
  circleBorderColor: string;
  circleBorderWidth: number;
}

export interface GradientLayerStyle {
  visible: boolean;
  startY: number; // 0..1 normalized
  endY: number; // 0..1 normalized
  color: string;
  opacity: number; // 0..1
}

export interface OverlayLayers {
  serial: TextLayerStyle;
  date: TextLayerStyle;
  subtitle: TextLayerStyle;
  title: TextLayerStyle;
  gym: TextLayerStyle;
  divider: DividerLayerStyle;
  grades: GradesLayerStyle;
  gradient: GradientLayerStyle;
}

export interface OverlayDesignPreset {
  id: string;
  name: string;
  description?: string;
  isBuiltIn?: boolean;
  updatedAt: string;
  aspectRatio: AspectRatio;
  layers: OverlayLayers;
}

export interface OverlayContent {
  serial: string;
  date: string;
  subtitle: string;
  title: string;
  gym: string;
  grades: GradeItem[];
}

export interface LayerBounds {
  id: DraggableLayerId;
  x: number; // canvas px
  y: number; // canvas px
  width: number; // canvas px
  height: number; // canvas px
}

export interface CanvasDimensions {
  width: number;
  height: number;
  scale: number; // relative to 1440px base width
}

export interface BackgroundTransform {
  scale: number; // 1 = cover
  offsetX: number; // -0.5..0.5
  offsetY: number; // -0.5..0.5
}
