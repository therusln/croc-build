import * as React from "react";
import { Slot } from "@/builder/Slot";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";

/**
 * Maps component names (matching scanner output) to their React implementations.
 * Add new components here as you grow the design system.
 */
// Renders a placeholder section preview in pending state. Once saved, the
// codemod produces a real <Slot id="section-..."> in source which renders
// the full drop-zone UI on next mount.
function Section(props: { className?: string }) {
  return React.createElement(
    "div",
    {
      className: props.className,
      style: {
        outline: "2px dashed rgb(34, 197, 94)",
        outlineOffset: 2,
        borderRadius: 8,
        padding: 24,
        textAlign: "center",
        color: "rgb(34, 197, 94)",
        fontSize: 12,
        fontFamily: "system-ui, sans-serif",
        fontWeight: 600,
      },
    },
    "new section · save to enable",
  );
}

export const componentRegistry = {
  Section,
  Slot,
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Input,
  Badge,
  Separator,
  Alert,
  AlertTitle,
  AlertDescription,
};
