"use client";

import { ResourceManager } from "@/components/catalog/ResourceManager";
import { RESOURCES } from "@/lib/resources";

export default function ConversationStartersPage() {
  return <ResourceManager config={RESOURCES["conversation-starters"]} />;
}
