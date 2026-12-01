import { WhotBoard } from "@/components/games/WhotBoard";

const RULES = [
  "Nigerian pack: circle and triangle have 12 cards, cross and square have 9, star has 7, plus five Whot cards. Not every number is in every shape.",
  "1 Hold On: you play again. 8 Suspension: the next player misses a turn.",
  "2 is Pick Two and 5 is Pick Three. In Nigerian play the next player can defend with the same card, and the draw stacks.",
  "14 General Market: everyone else draws one, then you play again.",
  "Whot (20) calls the next shape. Say last card when you have one left, or you pick two.",
  "Styles: Nigerian, No defence (pick cards cannot be stacked), and Plain market (match only).",
];

export const metadata = { title: "Whot" };

export default function WhotPage() {
  return (
    <main className="px-4">
      <h1 className="text-2xl font-extrabold">Whot</h1>
      <ul className="mt-2 mb-4 list-disc space-y-1 pl-5 text-sm text-ink/60">
        {RULES.map((rule) => <li key={rule}>{rule}</li>)}
      </ul>
      <WhotBoard />
    </main>
  );
}
