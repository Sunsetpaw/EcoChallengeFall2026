/**
 * @file Admin route for creating a new reusable ChallengeTemplate.
 */

import React from "react";
import { TemplateForm } from "../TemplateForm";

// Default export required by Next.js App Router route convention (exempt from
// the named-exports-only rule in code_guidelines.md; named exports fail build).
export default function NewTemplatePage(): React.JSX.Element {
  return <TemplateForm isEdit={false} />;
}
