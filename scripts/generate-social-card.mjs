import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import satori from "satori";
import { html } from "satori-html";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const font = (name) => readFileSync(path.join(repo, "src/assets/fonts", name));

const regular = font("SunghyunSans-Regular.latin.ttf");
const bold = font("SunghyunSans-Bold.latin.ttf");

const ogOptions = {
	fonts: [
		{ data: regular, name: "SunghyunSans", style: "normal", weight: 400 },
		{ data: bold, name: "SunghyunSans", style: "normal", weight: 700 },
	],
	height: 630,
	width: 1200,
};

const markup = html`
  <div
    tw="flex flex-col w-full h-full"
    style="display: flex; flex-direction: column; background-color: #f4f5f6; background-image: radial-gradient(circle at 12% 8%, rgba(114, 175, 224, 0.34), rgba(114, 175, 224, 0) 48%), radial-gradient(circle at 88% 12%, rgba(164, 134, 218, 0.30), rgba(164, 134, 218, 0) 48%), radial-gradient(circle at 72% 92%, rgba(114, 175, 224, 0.14), rgba(114, 175, 224, 0) 45%); color: #47525e;"
  >
    <div
      tw="flex w-full"
      style="display: flex; height: 6px; background-image: linear-gradient(90deg, #4086bf 0%, #7a45b8 100%);"
    ></div>
    <div tw="flex flex-col flex-1 w-full px-16 py-14 justify-center" style="display: flex; flex-direction: column;">
      <h1 tw="flex text-7xl tracking-tight" style="display: flex; margin: 0;">
        <span tw="font-bold" style="color: #2f628a;">Fancy</span>
        <span tw="font-normal" style="color: #6454b2;">Flow</span>
      </h1>
      <p tw="text-3xl mt-7" style="color: #4b5563;">Notes, study logs & everyday ideas</p>
    </div>
    <div
      tw="flex items-center justify-between w-full px-16 py-8 text-2xl"
      style="display: flex; border-top: 1px solid rgba(20, 26, 33, 0.09);"
    >
      <span style="color: #5b6673;">Personal blog · Astro</span>
      <span tw="font-bold" style="color: #3b709b;">fancyflow.cn</span>
    </div>
  </div>
`;

const svg = await satori(markup, ogOptions);
const png = new Resvg(svg).render().asPng();

const out = path.join(repo, "public/social-card.png");
writeFileSync(out, png);
console.log("wrote", path.relative(repo, out), png.length, "bytes");
