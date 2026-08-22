"use client";

import { ResourceManager } from "@/components/catalog/ResourceManager";
import { RESOURCES } from "@/lib/resources";

export default function StatesPage() {
  return <ResourceManager config={RESOURCES.states} />;
}
