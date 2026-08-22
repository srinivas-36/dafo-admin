"use client";

import { ResourceManager } from "@/components/catalog/ResourceManager";
import { RESOURCES } from "@/lib/resources";

export default function LanguagesPage() {
  return <ResourceManager config={RESOURCES.languages} />;
}
