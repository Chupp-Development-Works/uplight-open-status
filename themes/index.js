// Every theme you can pick at /manage. To add one, import its file and list it.
import banner from "./banner.html";
import board from "./board.html";
import compact from "./compact.html";
import journal from "./journal.html";
import panels from "./panels.html";
import split from "./split.html";
import standard from "./standard.html";

export default {
  standard: { source: standard, about: "A clear summary, then a list with daily history" },
  split: { source: split, about: "The status fills one side of the screen" },
  banner: { source: banner, about: "The status in a full-width band" },
  compact: { source: compact, about: "One line per site, for long lists" },
  panels: { source: panels, about: "A dark dashboard with a panel per site" },
  board: { source: board, about: "Tiles that fill the screen, for a TV" },
  journal: { source: journal, about: "Incident history first, services alongside" },
};
