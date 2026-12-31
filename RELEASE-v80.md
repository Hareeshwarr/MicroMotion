# Daylight and Graphite

The interface takes cues from the light, quiet backgrounds used by [Vitsœ](https://www.vitsoe.com/gb/606) and [Teenage Engineering](https://teenage.engineering/products/field-system). The copper wire and metal casing in the capsule illustration provided the colour reference for the moving figure and navigation details.

## See both versions

- [Daylight](https://micromotion-lab-preview.vercel.app/?theme=light) uses warm paper, graphite ink and oxide accents.
- [Graphite](https://micromotion-lab-preview.vercel.app/?theme=dark) uses dark mineral surfaces, warm off-white labels and copper highlights.

A first visit opens in Daylight. Use the sun or moon button to store a preference on this browser. A theme query on a shared link overrides the preference for that page. The outer application and the embedded laboratory instruments share a palette. Individual charts, colour maps, fault indicators and camera feeds retain their own visual scales.

## Typography and illustration

Section headings use [Source Serif 4](https://github.com/google/fonts/tree/main/ofl/sourceserif4) by Adobe, distributed under the [SIL Open Font License](public/source-serif.txt). The local font is a Latin subset at optical size 55 and weight 430. Inter remains the interface face and Geist Mono is used for instrument readings. Fonts and the procedural illustration work without requests to third-party font or image hosts.

The rotating illustration is a conceptual drawing of a swarm. Use the arrow keys, drag the illustration or reset the angle by pressing Home. The adjacent study link opens the experiment. The illustration does not provide measurement data.

## Checks

Run `npm run test:preview` and `node hosting/client/workspace-test.mjs`. For a build with project sync configured, use the same public Supabase settings for the build and page tests. The page tests compare generated HTML with source templates, including the visibility of the login form.
