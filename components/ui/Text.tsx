import { Text as RNText, TextProps } from "react-native";

import { TABULAR, TYPE, TypeVariant } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

type Tone = "ink" | "muted" | "subtle" | "primary" | "danger" | "onTile" | "onTileMuted" | "onPrimary";

export interface TxtProps extends TextProps {
  variant?: TypeVariant;
  tone?: Tone;
  color?: string;
  /** Tabular figures for numbers. */
  num?: boolean;
  center?: boolean;
}

export function Txt({ variant = "body", tone = "ink", color, num, center, style, ...rest }: TxtProps) {
  const { c } = useTheme();
  const toneColor = {
    ink: c.ink,
    muted: c.inkMuted,
    subtle: c.inkSubtle,
    primary: c.primary,
    danger: c.danger,
    onTile: c.onTile,
    onTileMuted: c.onTileMuted,
    onPrimary: c.onPrimary,
  }[tone];
  return (
    <RNText
      style={[
        TYPE[variant],
        { color: color ?? toneColor },
        num && TABULAR,
        center && { textAlign: "center" },
        style,
      ]}
      {...rest}
    />
  );
}
