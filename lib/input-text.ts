// The one way to style a TextInput: `style={inputText(TYPE.body, { ... })}`.
//
// Android's text box reads a line height that was set and then "undefined" as
// 0, and paints what's typed on a line with no height: the text is there but
// nobody can see it. So the settings that cause trouble are left out
// completely, never set to undefined. (A real line height clips letters, and
// our own font and tracking are unreliable in password fields.)
import { Platform, StyleProp, StyleSheet, TextStyle } from "react-native";

const DROP = Platform.OS === "web" ? (["lineHeight"] as const) : (["lineHeight", "fontFamily", "letterSpacing"] as const);

export function inputText(...styles: StyleProp<TextStyle>[]): TextStyle {
  const flat = { ...StyleSheet.flatten(styles) };
  for (const key of DROP) delete flat[key];
  // Any other undefined value would also reach Android as "reset this".
  for (const key of Object.keys(flat) as (keyof TextStyle)[]) if (flat[key] === undefined) delete flat[key];
  return flat;
}
