import { openDesign } from "@canva/design";
import type { DesignEditing } from "@canva/design";

// Finds all text elements whose entire content is {{key}} and replaces with value.
// Returns the number of placeholders successfully filled.
export async function fillPlaceholders(
  data: Record<string, string>
): Promise<{ filled: number; missing: string[] }> {
  let filled = 0;
  const found = new Set<string>();

  await openDesign({ type: "current_page" }, async (session) => {
    if (session.page.type !== "absolute") {
      throw new Error(
        "This page type is not supported. Open a poster or infographic, not a doc."
      );
    }

    walkElements(session.page.elements, (element) => {
      if (element.type !== "text") return;
      const current = element.text.readPlaintext();
      const match = current.trim().match(/^\{\{([^}]+)\}\}$/);
      if (!match) return;
      const key = match[1];
      if (!(key in data)) return;
      element.text.replaceText(
        { index: 0, length: current.length },
        data[key]
      );
      found.add(key);
      filled++;
    });

    await session.sync();
  });

  const missing = Object.keys(data).filter((k) => !found.has(k));
  return { filled, missing };
}

function walkElements(
  elements: DesignEditing.ElementList,
  cb: (el: DesignEditing.AbsoluteElement) => void
): void {
  elements.forEach((el) => {
    cb(el);
    // Recurse into groups — their children are in `.contents`
    if (el.type === "group") {
      el.contents.forEach((child) => cb(child));
    }
  });
}
