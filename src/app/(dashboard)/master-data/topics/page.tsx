"use client";

import { ResourceManager } from "@/components/catalog/ResourceManager";
import { RESOURCES } from "@/lib/resources";

export default function TopicsPage() {
  return <ResourceManager config={RESOURCES.topics} />;
}
