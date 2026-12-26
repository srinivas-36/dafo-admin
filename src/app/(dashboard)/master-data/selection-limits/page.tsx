"use client";

import { ResourceManager } from "@/components/catalog/ResourceManager";
import { RESOURCES } from "@/lib/resources";

export default function SelectionLimitsPage() {
  return <ResourceManager config={RESOURCES["selection-limits"]} />;
}
