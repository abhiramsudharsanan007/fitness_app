// How much room the floating phone tab bar takes at the bottom of the screen.
// Screens add it to their scroll padding and pinned bars sit above it.
import { createContext, useContext } from "react";

export const TabSpace = createContext(0);
export const useTabSpace = () => useContext(TabSpace);
