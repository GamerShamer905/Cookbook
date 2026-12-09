// Sample recipes for the mockups. Ingredients are [quantity, unit, item] so the scaler can
// multiply them; {h: "..."} is a subheading. Steps carry minutes (m), whether your hands are
// busy (a: true) or you're waiting on the oven or hob (a: false), and heat 0 to 3.
window.RECIPES = [
  {
    slug: "lemon-drizzle-cake", no: 1, title: "Lemon Drizzle Cake", course: "Baking", cuisine: "British",
    serves: 8, unit: "slices", prep: 15, cook: 45, difficulty: "Easy", added: "2 Nov 2026",
    intro: "The first cake I got right without ringing my nan. Sharp, sticky, and better on day two.",
    ingredients: [
      [225, "g", "softened butter"], [225, "g", "caster sugar"], [4, "", "eggs"],
      [225, "g", "self-raising flour"], [1, "", "lemon, zested"],
      { h: "For the drizzle" },
      [1.5, "", "lemons, juiced"], [85, "g", "granulated sugar"],
    ],
    steps: [
      { t: "Heat the oven to 180°C (160°C fan) and line a 2lb loaf tin.", m: 2, a: true, heat: 0 },
      { t: "Beat the butter and caster sugar until pale and fluffy.", m: 5, a: true, heat: 0 },
      { t: "Beat in the eggs one at a time, then fold in the flour and zest.", m: 5, a: true, heat: 0 },
      { t: "Scrape into the tin and bake until a skewer comes out clean.", m: 45, a: false, heat: 2 },
      { t: "Stir the lemon juice and granulated sugar together. Poke the warm cake all over and pour it on.", m: 3, a: true, heat: 0 },
      { t: "Leave it in the tin until cold, so the drizzle sets into a crust.", m: 30, a: false, heat: 0 },
    ],
    tip: "Use granulated sugar for the drizzle, not icing sugar. It sets crunchy.",
  },
  {
    slug: "chicken-tikka-masala", no: 2, title: "Chicken Tikka Masala", course: "Mains", cuisine: "British Indian",
    serves: 4, unit: "people", prep: 20, cook: 40, difficulty: "Medium", added: "9 Nov 2026",
    intro: "Friday night food. Marinate it in the morning if you can, but even an hour helps.",
    ingredients: [
      [600, "g", "chicken thighs, in chunks"], [150, "g", "natural yoghurt"], [2, "tsp", "garam masala"],
      [1, "tsp", "chilli powder"],
      { h: "For the sauce" },
      [1, "tbsp", "oil"], [1, "", "onion, finely chopped"], [3, "cloves", "garlic, grated"],
      [1, "thumb", "ginger, grated"], [400, "g", "chopped tomatoes"], [100, "ml", "double cream"],
      [1, "handful", "coriander"],
    ],
    steps: [
      { t: "Mix the chicken with the yoghurt, garam masala, chilli and a pinch of salt. Leave it for at least an hour.", m: 10, a: true, heat: 0 },
      { t: "Grill the chicken on a hot tray until it chars at the edges.", m: 12, a: false, heat: 3 },
      { t: "Fry the onion in the oil until soft and golden.", m: 10, a: true, heat: 2 },
      { t: "Add the garlic and ginger for a minute, then the tomatoes. Simmer for 10 minutes.", m: 12, a: false, heat: 1 },
      { t: "Blend it smooth if you like, then stir in the cream and the chicken and simmer 5 more minutes.", m: 6, a: true, heat: 1 },
      { t: "Scatter the coriander over and serve with rice or naan.", m: 1, a: true, heat: 0 },
    ],
    tip: "Thighs stay juicy. Breast works too, but take it off the grill a minute early.",
  },
  {
    slug: "garlic-roast-potatoes", no: 3, title: "Garlic Roast Potatoes", course: "Sides", cuisine: "British",
    serves: 6, unit: "people", prep: 10, cook: 55, difficulty: "Easy", added: "12 Nov 2026",
    intro: "Crunchy outside, fluffy inside. Shaking them in the pan is the whole trick.",
    ingredients: [
      [1.5, "kg", "Maris Piper potatoes"], [5, "tbsp", "oil or goose fat"], [6, "cloves", "garlic, unpeeled"],
      [2, "sprigs", "rosemary"], [1, "tsp", "flaky salt"],
    ],
    steps: [
      { t: "Heat the oven to 220°C with the fat in a big roasting tin.", m: 10, a: false, heat: 3 },
      { t: "Peel the potatoes, cut them into big chunks and boil for 8 minutes.", m: 12, a: false, heat: 2 },
      { t: "Drain, let them steam for 2 minutes, then shake the pan to rough up the edges.", m: 3, a: true, heat: 0 },
      { t: "Tip them carefully into the hot fat and turn to coat.", m: 2, a: true, heat: 0 },
      { t: "Roast for 30 minutes, turn them, add the garlic and rosemary, and roast 20 more.", m: 50, a: false, heat: 3 },
      { t: "Sprinkle with the salt and serve straight away.", m: 1, a: true, heat: 0 },
    ],
    tip: "Let them steam dry before they go in. Wet potatoes don't crisp.",
  },
  {
    slug: "apple-crumble", no: 4, title: "Apple Crumble", course: "Desserts", cuisine: "British",
    serves: 6, unit: "people", prep: 15, cook: 40, difficulty: "Easy", added: "16 Nov 2026",
    intro: "Sunday pudding. More crumble than apple, which is how it should be.",
    ingredients: [
      [6, "", "apples, peeled and sliced"], [2, "tbsp", "sugar"], [1, "tsp", "cinnamon"],
      { h: "For the crumble" },
      [200, "g", "plain flour"], [100, "g", "cold butter, cubed"], [100, "g", "demerara sugar"], [50, "g", "oats"],
    ],
    steps: [
      { t: "Heat the oven to 190°C (180°C fan).", m: 1, a: true, heat: 0 },
      { t: "Toss the apples with the sugar and cinnamon and tip them into a baking dish.", m: 5, a: true, heat: 0 },
      { t: "Rub the butter into the flour with your fingertips until it looks like breadcrumbs.", m: 6, a: true, heat: 0 },
      { t: "Stir in the demerara and oats and scatter it over the apples. Don't press it down.", m: 2, a: true, heat: 0 },
      { t: "Bake until golden and bubbling at the edges.", m: 40, a: false, heat: 2 },
      { t: "Let it sit for 5 minutes, then serve with custard.", m: 5, a: false, heat: 0 },
    ],
    tip: "Keep a bag of crumble mix in the freezer and pudding is 40 minutes away, any night.",
  },
  {
    slug: "shakshuka", no: 5, title: "Shakshuka", course: "Breakfast", cuisine: "North African",
    serves: 2, unit: "people", prep: 10, cook: 25, difficulty: "Easy", added: "21 Nov 2026",
    intro: "Eggs cooked in a spicy tomato sauce. One pan, and bread for dipping.",
    ingredients: [
      [1, "tbsp", "olive oil"], [1, "", "onion, sliced"], [1, "", "red pepper, sliced"],
      [2, "cloves", "garlic, sliced"], [1, "tsp", "ground cumin"], [1, "tsp", "smoked paprika"],
      [400, "g", "chopped tomatoes"], [4, "", "eggs"], [50, "g", "feta"], [1, "handful", "parsley"],
    ],
    steps: [
      { t: "Soften the onion and pepper in the oil.", m: 8, a: true, heat: 2 },
      { t: "Add the garlic and spices and cook for a minute.", m: 1, a: true, heat: 2 },
      { t: "Pour in the tomatoes and simmer until thick.", m: 10, a: false, heat: 1 },
      { t: "Make four dips in the sauce and crack an egg into each.", m: 2, a: true, heat: 1 },
      { t: "Put a lid on and cook until the whites set but the yolks still run.", m: 7, a: false, heat: 1 },
      { t: "Crumble over the feta and parsley and eat it from the pan.", m: 1, a: true, heat: 0 },
    ],
    tip: "Take it off the heat while the whites still wobble a bit. They keep cooking.",
  },
  {
    slug: "miso-butter-noodles", no: 6, title: "Miso Butter Noodles", course: "Mains", cuisine: "Japanese-ish",
    serves: 2, unit: "people", prep: 5, cook: 10, difficulty: "Easy", added: "25 Nov 2026",
    intro: "What I make at 10pm. Six ingredients and a kettle.",
    ingredients: [
      [200, "g", "dried udon or ramen noodles"], [2, "tbsp", "butter"], [1, "tbsp", "white miso"],
      [1, "tsp", "soy sauce"], [2, "", "spring onions, sliced"], [1, "tsp", "chilli crisp, if you like"],
    ],
    steps: [
      { t: "Boil the noodles as the packet says.", m: 5, a: false, heat: 3 },
      { t: "Mash the butter, miso and soy together in a big bowl.", m: 2, a: true, heat: 0 },
      { t: "Drain the noodles, keeping a splash of the water, and toss them in the bowl until glossy.", m: 2, a: true, heat: 0 },
      { t: "Top with the spring onions and chilli crisp.", m: 1, a: true, heat: 0 },
    ],
    tip: "The starchy noodle water makes the sauce stick. Don't skip it.",
  },
  {
    slug: "banana-bread", no: 7, title: "Banana Bread", course: "Baking", cuisine: "American",
    serves: 10, unit: "slices", prep: 15, cook: 60, difficulty: "Easy", added: "30 Nov 2026",
    intro: "For the bananas that went black on the counter. The blacker the better.",
    ingredients: [
      [3, "", "very ripe bananas"], [75, "g", "butter, melted"], [150, "g", "light brown sugar"],
      [1, "", "egg, beaten"], [1, "tsp", "vanilla extract"], [1, "tsp", "bicarbonate of soda"],
      [190, "g", "plain flour"], [1, "pinch", "salt"],
    ],
    steps: [
      { t: "Heat the oven to 175°C and line a loaf tin.", m: 2, a: true, heat: 0 },
      { t: "Mash the bananas in a bowl and stir in the melted butter.", m: 3, a: true, heat: 0 },
      { t: "Mix in the sugar, egg and vanilla.", m: 2, a: true, heat: 0 },
      { t: "Sprinkle over the bicarb and salt, then fold in the flour until it only just disappears.", m: 3, a: true, heat: 0 },
      { t: "Bake for about an hour. Cover it with foil if the top browns too fast.", m: 60, a: false, heat: 2 },
      { t: "Cool in the tin for 10 minutes before turning it out.", m: 10, a: false, heat: 0 },
    ],
    tip: "Stop mixing once the flour is gone. Overmixed banana bread goes rubbery.",
  },
  {
    slug: "mango-lassi", no: 8, title: "Mango Lassi", course: "Drinks", cuisine: "Indian",
    serves: 2, unit: "glasses", prep: 5, cook: 0, difficulty: "Easy", added: "4 Dec 2026",
    intro: "Tinned Alphonso mango pulp beats fresh here. I'm not sorry.",
    ingredients: [
      [250, "g", "mango pulp"], [250, "g", "natural yoghurt"], [100, "ml", "cold milk"],
      [1, "tbsp", "sugar"], [1, "pinch", "ground cardamom"], [4, "", "ice cubes"],
    ],
    steps: [
      { t: "Blend everything except the ice until smooth.", m: 2, a: true, heat: 0 },
      { t: "Taste it and add more sugar if the mango isn't sweet enough.", m: 1, a: true, heat: 0 },
      { t: "Pour over the ice.", m: 1, a: true, heat: 0 },
    ],
    tip: "Chill the glasses first if it's hot out.",
  },
];
window.COURSES = ["Breakfast", "Mains", "Sides", "Desserts", "Baking", "Drinks"];
