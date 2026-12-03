// One data source on the Connections screen: icon, name, what it brings in,
// a status pill, and its controls underneath.
import { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { Card, IconBadge, IconName, Pill, Row, Txt } from "@/components/ui";
import { SPACE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export type Status = "active" | "ready" | "soon" | "off";

export function Source({
  icon,
  color,
  name,
  status,
  statusLabel,
  what,
  children,
}: {
  icon: IconName;
  color: string;
  name: string;
  status: Status;
  statusLabel: string;
  what: string;
  children?: ReactNode;
}) {
  const { c } = useTheme();
  const pill = { active: c.success, ready: c.primary, soon: c.inkSubtle, off: c.danger }[status];
  return (
    <Card style={{ flexGrow: 1 }}>
      <View style={{ gap: SPACE.md }}>
        <Row gap={12} align="flex-start">
          <IconBadge icon={icon} color={color} size={44} shape="square" tinted />
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong">{name}</Txt>
            <Txt variant="caption" tone="muted">
              {what}
            </Txt>
          </View>
          <Pill label={statusLabel} color={pill} />
        </Row>
        {children ? <View style={[styles.body, { borderTopColor: c.hairline }]}>{children}</View> : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  body: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: SPACE.md },
});
