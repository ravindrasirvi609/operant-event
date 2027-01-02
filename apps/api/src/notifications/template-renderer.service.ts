import { BadRequestException, Injectable } from '@nestjs/common';

const VARIABLE_PATTERN = /\{\{\s*([\w.]+)\s*\}\}/g;

/** Names of the {{variables}} a text uses, each once. */
export function templateVariables(template: string): string[] {
  return [
    ...new Set(
      Array.from(template.matchAll(VARIABLE_PATTERN), ([, name]) => name),
    ),
  ];
}

@Injectable()
export class TemplateRendererService {
  /**
   * Missing data for a referenced variable is a clear error, never a silent
   * blank. Optional text, such as a reason, is passed as '' and leaves no gap.
   */
  render(template: string, data: Record<string, string>): string {
    const hasBlank = templateVariables(template).some(
      (name) => data[name] === '',
    );
    const text = template.replace(VARIABLE_PATTERN, (_match, key: string) => {
      if (!(key in data)) {
        throw new BadRequestException(
          `Template references unknown variable "${key}".`,
        );
      }
      return data[key];
    });
    return hasBlank ? text.replace(/\n{3,}/g, '\n\n').trimEnd() : text;
  }
}
