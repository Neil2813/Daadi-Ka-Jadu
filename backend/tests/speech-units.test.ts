import test from "node:test"
import assert from "node:assert/strict"
import { expandGramUnit } from "../src/lib/speech-units"
import { LANGUAGES } from "../src/lib/languages"

test("narration expands gram abbreviations in every supported language", () => {
  const expected = ["gram", "ग्राम", "ಗ್ರಾಂ", "గ్రాములు", "கிராம்", "ഗ്രാം", "ग्रॅम", "ଗ୍ରାମ", "গ্রাম", "ગ્રામ", "گرام"]
  LANGUAGES.forEach((language, i) => {
    assert.equal(expandGramUnit("Add 5.1 g cumin and 3g chilli.", language),
      "Add 5.1 " + expected[i] + " cumin and 3 " + expected[i] + " chilli.")
  })
})

test("gram expansion preserves ranges and leaves words and other units alone", () => {
  assert.equal(expandGramUnit("Use 3–4 g, 2 kg and ginger. Vitamin B12 g.", "en"),
    "Use 3–4 gram, 2 kg and ginger. Vitamin B12 g.")
  assert.equal(expandGramUnit("२.५ g नमक", "hi"), "२.५ ग्राम नमक")
})
