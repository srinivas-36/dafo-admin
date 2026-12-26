export type FieldType = "text" | "number" | "select" | "url" | "json" | "boolean";

export type FieldDef = {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  help?: string;
  /** Show in table columns */
  table?: boolean;
  /** Show in create/edit form */
  form?: boolean;
  /** Read-only display in table (e.g. related name) */
  readOnly?: boolean;
  /** For select fields: catalog endpoint to load options */
  optionsEndpoint?: string;
  /** Static choices when the field is not a related record. */
  options?: { value: string; label: string }[];
  optionLabelKey?: string;
  /** Join these record fields for the option label, e.g. name and code. */
  optionLabelKeys?: string[];
  optionValueKey?: string;
  allowEmpty?: boolean;
  emptyLabel?: string;
  /** Default value for new records */
  defaultValue?: string | number | boolean | null;
  mono?: boolean;
  minWidth?: string;
};

export type ResourceConfig = {
  key: string;
  title: string;
  singular: string;
  description: string;
  endpoint: string;
  searchPlaceholder: string;
  fields: FieldDef[];
};

const MASTER = "/api/v1/master-data";

const activeCol: FieldDef = {
  key: "is_active",
  label: "Status",
  type: "text",
  table: true,
  form: false,
  readOnly: true,
  minWidth: "6.5rem",
};

const sortCol: FieldDef = {
  key: "sort_order",
  label: "Sort",
  type: "number",
  required: true,
  table: true,
  form: true,
  defaultValue: 0,
  help: "Lower numbers appear first",
  minWidth: "5rem",
};

export const RESOURCES: Record<string, ResourceConfig> = {
  countries: {
    key: "countries",
    title: "Countries",
    singular: "Country",
    description: "ISO country codes used for universities and profiles.",
    endpoint: `${MASTER}/countries/`,
    searchPlaceholder: "Search by name or code…",
    fields: [
      { key: "code", label: "Code", type: "text", required: true, table: true, form: true, placeholder: "IN", help: "Unique code, stored uppercase", mono: true, minWidth: "5rem" },
      { key: "name", label: "Name", type: "text", required: true, table: true, form: true, placeholder: "India", minWidth: "12rem" },
      sortCol,
      activeCol,
    ],
  },
  states: {
    key: "states",
    title: "States",
    singular: "State",
    description: "States and regions belonging to a country.",
    endpoint: `${MASTER}/states/`,
    searchPlaceholder: "Search by name or code…",
    fields: [
      {
        key: "country",
        label: "Country",
        type: "select",
        required: true,
        table: true,
        form: true,
        optionsEndpoint: `${MASTER}/countries/`,
        optionLabelKey: "name",
        optionValueKey: "id",
        minWidth: "10rem",
      },
      { key: "code", label: "Code", type: "text", required: true, table: true, form: true, placeholder: "TG", mono: true, minWidth: "5rem" },
      { key: "name", label: "Name", type: "text", required: true, table: true, form: true, placeholder: "Telangana", minWidth: "12rem" },
      sortCol,
      activeCol,
    ],
  },
  cities: {
    key: "cities",
    title: "Cities",
    singular: "City",
    description: "Cities belonging to a state.",
    endpoint: `${MASTER}/cities/`,
    searchPlaceholder: "Search by city name…",
    fields: [
      {
        key: "state",
        label: "State",
        type: "select",
        required: true,
        table: true,
        form: true,
        optionsEndpoint: `${MASTER}/states/`,
        optionLabelKey: "name",
        optionValueKey: "id",
        minWidth: "10rem",
      },
      { key: "name", label: "Name", type: "text", required: true, table: true, form: true, placeholder: "Hyderabad", minWidth: "12rem" },
      { key: "latitude", label: "Latitude", type: "number", table: false, form: true, placeholder: "17.385" },
      { key: "longitude", label: "Longitude", type: "number", table: false, form: true, placeholder: "78.4867" },
      sortCol,
      activeCol,
    ],
  },
  languages: {
    key: "languages",
    title: "Languages",
    singular: "Language",
    description: "Languages available for student profiles and content preferences.",
    endpoint: `${MASTER}/languages/`,
    searchPlaceholder: "Search by name or code…",
    fields: [
      { key: "code", label: "Code", type: "text", required: true, table: true, form: true, placeholder: "en", help: "Stored lowercase, e.g. en or pt-br", mono: true, minWidth: "5rem" },
      { key: "name", label: "Name", type: "text", required: true, table: true, form: true, placeholder: "English", minWidth: "10rem" },
      { key: "native_name", label: "Native name", type: "text", table: true, form: true, placeholder: "English", minWidth: "10rem" },
      sortCol,
      activeCol,
    ],
  },
  "academic-levels": {
    key: "academic-levels",
    title: "Academic Levels",
    singular: "Academic Level",
    description: "Degree levels used when classifying courses and student programs.",
    endpoint: `${MASTER}/academic-levels/`,
    searchPlaceholder: "Search by name or code…",
    fields: [
      { key: "code", label: "Code", type: "text", required: true, table: true, form: true, placeholder: "MASTER", help: "Unique code, stored uppercase", mono: true, minWidth: "8rem" },
      { key: "name", label: "Name", type: "text", required: true, table: true, form: true, placeholder: "Master", minWidth: "10rem" },
      { key: "description", label: "Description", type: "text", table: false, form: true, placeholder: "Optional description" },
      sortCol,
      activeCol,
    ],
  },
  "signup-roles": {
    key: "signup-roles",
    title: "Signup Roles",
    singular: "Signup role",
    description: "Role chips on product signup. Required roles stay selected. Step flags decide which questions appear.",
    endpoint: `${MASTER}/signup-roles/`,
    searchPlaceholder: "Search by name or code…",
    fields: [
      { key: "code", label: "Code", type: "text", required: true, table: true, form: true, placeholder: "international-student", help: "Stored lowercase", mono: true, minWidth: "12rem" },
      { key: "name", label: "Name", type: "text", required: true, table: true, form: true, placeholder: "International Student", minWidth: "12rem" },
      { key: "icon", label: "Icon", type: "text", table: true, form: true, placeholder: "globe", help: "Use globe or briefcase", minWidth: "7rem" },
      { key: "is_required", label: "Required", type: "boolean", table: true, form: true, defaultValue: false, help: "Always selected and cannot be turned off" },
      { key: "includes_student_steps", label: "Student steps", type: "boolean", table: true, form: true, defaultValue: false, help: "Collect international-student details" },
      { key: "includes_job_steps", label: "Job steps", type: "boolean", table: true, form: true, defaultValue: false, help: "Collect job-seeker details" },
      { key: "description", label: "Description", type: "text", table: false, form: true, placeholder: "Optional description" },
      sortCol,
      activeCol,
    ],
  },
  topics: {
    key: "topics",
    title: "Topics",
    singular: "Topic",
    description: "Interest topics students can select during onboarding and discovery.",
    endpoint: `${MASTER}/topics/`,
    searchPlaceholder: "Search by name or code…",
    fields: [
      { key: "code", label: "Code", type: "text", required: true, table: true, form: true, placeholder: "DAILY_LIFE", help: "Unique code, stored uppercase", mono: true, minWidth: "10rem" },
      { key: "name", label: "Name", type: "text", required: true, table: true, form: true, placeholder: "Daily life", minWidth: "10rem" },
      { key: "description", label: "Description", type: "text", table: false, form: true, placeholder: "Optional description" },
      sortCol,
      activeCol,
    ],
  },
  "selection-limits": {
    key: "selection-limits",
    title: "Selection Limits",
    singular: "Selection limit",
    description: "Minimum and maximum matching chips a student can select. One row per category. All categories caps the whole picker.",
    endpoint: `${MASTER}/chip-category-limits/`,
    searchPlaceholder: "Search by category…",
    fields: [
      {
        key: "category",
        label: "Category",
        type: "select",
        required: true,
        table: true,
        form: true,
        options: [
          { value: "MOOD", label: "Mood" },
          { value: "SITUATION", label: "Situation" },
          { value: "CAREER", label: "Career" },
          { value: "STUDIES", label: "Studies" },
          { value: "LIFESTYLE", label: "Lifestyle" },
          { value: "TOTAL", label: "All categories" },
        ],
        minWidth: "10rem",
      },
      {
        key: "min_selections",
        label: "Minimum",
        type: "number",
        required: true,
        table: true,
        form: true,
        defaultValue: 0,
        help: "0 means optional. Mood and Situation start at 2.",
        minWidth: "6rem",
      },
      {
        key: "max_selections",
        label: "Maximum",
        type: "number",
        required: true,
        table: true,
        form: true,
        defaultValue: 1,
        help: "At least 1",
        minWidth: "6rem",
      },
      sortCol,
      activeCol,
    ],
  },
  "mood-conflicts": {
    key: "mood-conflicts",
    title: "Mood Conflicts",
    singular: "Mood conflict",
    description: "Moods that cannot be selected together. Each pair is stored once and blocks both directions.",
    endpoint: `${MASTER}/chip-mood-conflicts/`,
    searchPlaceholder: "Search by mood name or code…",
    fields: [
      {
        key: "chip",
        label: "Mood",
        type: "select",
        required: true,
        table: true,
        form: true,
        optionsEndpoint: `${MASTER}/chips/?category=MOOD`,
        optionLabelKeys: ["name", "code"],
        optionValueKey: "id",
        minWidth: "12rem",
      },
      {
        key: "blocked_chip",
        label: "Unavailable with",
        type: "select",
        required: true,
        table: true,
        form: true,
        optionsEndpoint: `${MASTER}/chips/?category=MOOD`,
        optionLabelKeys: ["name", "code"],
        optionValueKey: "id",
        minWidth: "12rem",
      },
      activeCol,
    ],
  },
  "conversation-starters": {
    key: "conversation-starters",
    title: "Conversation Starters",
    singular: "Conversation starter",
    description: "Prompts shown on the live call screen. Students see the name as the sentence.",
    endpoint: `${MASTER}/conversation-starters/`,
    searchPlaceholder: "Search by prompt or code…",
    fields: [
      { key: "code", label: "Code", type: "text", required: true, table: true, form: true, placeholder: "CS01", help: "Unique code, stored uppercase", mono: true, minWidth: "6rem" },
      { key: "name", label: "Prompt", type: "text", required: true, table: true, form: true, placeholder: "What's been on your mind lately?", minWidth: "18rem" },
      sortCol,
      activeCol,
    ],
  },
  universities: {
    key: "universities",
    title: "Universities",
    singular: "University",
    description: "Institutions that students belong to.",
    endpoint: `${MASTER}/universities/`,
    searchPlaceholder: "Search by name or code…",
    fields: [
      { key: "code", label: "Code", type: "text", required: true, table: true, form: true, placeholder: "IITH", mono: true, minWidth: "6rem" },
      { key: "name", label: "Name", type: "text", required: true, table: true, form: true, placeholder: "IIT Hyderabad", minWidth: "14rem" },
      { key: "short_name", label: "Short name", type: "text", table: true, form: true, placeholder: "IITH", minWidth: "8rem" },
      {
        key: "country",
        label: "Country",
        type: "select",
        required: true,
        table: true,
        form: true,
        optionsEndpoint: `${MASTER}/countries/`,
        optionLabelKey: "name",
        optionValueKey: "id",
        minWidth: "8rem",
      },
      {
        key: "state",
        label: "State",
        type: "select",
        table: true,
        form: true,
        optionsEndpoint: `${MASTER}/states/`,
        optionLabelKey: "name",
        optionValueKey: "id",
        allowEmpty: true,
        emptyLabel: "No state",
        minWidth: "8rem",
      },
      {
        key: "city",
        label: "City",
        type: "select",
        table: true,
        form: true,
        optionsEndpoint: `${MASTER}/cities/`,
        optionLabelKey: "name",
        optionValueKey: "id",
        allowEmpty: true,
        emptyLabel: "No city",
        minWidth: "8rem",
      },
      { key: "website", label: "Website", type: "url", table: false, form: true, placeholder: "https://…" },
      sortCol,
      activeCol,
    ],
  },
};

export function resourceFromHref(href: string): ResourceConfig | undefined {
  const key = href.split("/").filter(Boolean).pop();
  return key ? RESOURCES[key] : undefined;
}
