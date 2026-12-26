import type { ComponentType, SVGProps } from "react";
import {
  IconBuilding,
  IconGlobe,
  IconGraduation,
  IconLanguage,
  IconTag,
} from "@/components/ui/Icons";

export type NavItem = {
  label: string;
  href: string;
  description?: string;
  icon?: ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;
};

export type NavGroup = {
  id: string;
  label: string;
  items: NavItem[];
};

export const MASTER_DATA_NAV: NavGroup = {
  id: "master-data",
  label: "Master Data",
  items: [
    {
      label: "Countries",
      href: "/master-data/countries",
      description: "ISO country codes used across the platform",
      icon: IconGlobe,
    },
    {
      label: "States",
      href: "/master-data/states",
      description: "States and regions belonging to a country",
      icon: IconGlobe,
    },
    {
      label: "Cities",
      href: "/master-data/cities",
      description: "Cities belonging to a state",
      icon: IconGlobe,
    },
    {
      label: "Universities",
      href: "/master-data/universities",
      description: "Institutions students can belong to",
      icon: IconBuilding,
    },
    {
      label: "Academic Levels",
      href: "/master-data/academic-levels",
      description: "Degree levels such as Bachelor, Master, PhD",
      icon: IconGraduation,
    },
    {
      label: "Languages",
      href: "/master-data/languages",
      description: "Languages available for profiles and content",
      icon: IconLanguage,
    },
    {
      label: "Signup Roles",
      href: "/master-data/signup-roles",
      description: "Role chips shown during product signup",
      icon: IconTag,
    },
    {
      label: "Topics",
      href: "/master-data/topics",
      description: "Interest and conversation topics",
      icon: IconTag,
    },
    {
      label: "Conversation Starters",
      href: "/master-data/conversation-starters",
      description: "Prompts shown during a live call",
      icon: IconTag,
    },
    {
      label: "Selection Limits",
      href: "/master-data/selection-limits",
      description: "How many chips a student can select",
      icon: IconTag,
    },
    {
      label: "Mood Conflicts",
      href: "/master-data/mood-conflicts",
      description: "Moods that cannot be selected together",
      icon: IconTag,
    },
  ],
};

export const MATCHING_NAV: NavGroup = {
  id: "matching",
  label: "Matching",
  items: [
    {
      label: "Notification hold",
      href: "/matching/push-cooldown",
      description: "Turn the incoming-notification wait on or off, and set how long it lasts",
      icon: IconTag,
    },
  ],
};

export const SIDEBAR_GROUPS: NavGroup[] = [MASTER_DATA_NAV, MATCHING_NAV];
