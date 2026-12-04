// Body now lives in Progress. Old links and bookmarks to /body land there.
import { Redirect } from "expo-router";

export default function Body() {
  return <Redirect href="/trends?view=body" />;
}
