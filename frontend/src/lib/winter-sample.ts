import type { RecipeData } from "@/lib/schema"

export const winterTranscript = "Gajar ka halwa banate hain. Ek kilo gajar kaddukas karo. Ek litre doodh daalo. Thoda sa elaichi powder daalna. Gajar aur doodh ko pakao jab tak doodh sukhne lage. Ghee mein bhuno jab tak khushboo aaye. Cheeni milao aur badam se sajao."

// An authored example for the offline walkthrough, not a real family recording.
export const winterSample: RecipeData = {
  _id: "winter-sample", memoId: "", title: "Gajar ka Halwa",
  summary: "A slow-cooked winter carrot pudding with milk, ghee and cardamom.",
  servings: 4, prepMin: 15, cookMin: 45, tags: ["Winter", "Dessert"], tips: [],
  ingredients: [
    { name: "Carrots", qty: 1, unit: "kg", quantityType: "exact", sourcePhrase: "Ek kilo gajar" },
    { name: "Milk", qty: 1, unit: "litre", quantityType: "exact", sourcePhrase: "Ek litre doodh" },
    { name: "Cardamom powder", qty: "0.5", unit: "tsp", quantityType: "estimated", sourcePhrase: "Thoda sa elaichi powder" },
    { name: "Ghee", qty: 30, unit: "g", quantityType: "unknown", sourcePhrase: "Ghee mein bhuno" },
    { name: "Sugar", qty: 100, unit: "g", quantityType: "unknown", sourcePhrase: "Cheeni milao" },
    { name: "Almonds", qty: 15, unit: "g", quantityType: "unknown", sourcePhrase: "badam se sajao" },
  ],
  steps: [
    { instruction: "Grate the carrots finely.", sensoryCue: "The shreds should be fine and even." },
    { instruction: "Cook the grated carrots in milk until the milk begins to reduce.", sensoryCue: "The mixture looks thick and moist." },
    { instruction: "Add ghee and roast gently until fragrant. Stir in cardamom and sugar.", sensoryCue: "Look for a glossy mixture with a warm aroma." },
    { instruction: "Finish with sliced almonds and serve warm." },
  ],
}
