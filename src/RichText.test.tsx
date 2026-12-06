// @vitest-environment jsdom
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { RichText } from "./RichText";

function render(text:string) {
  const root=document.createElement("div");
  root.innerHTML=renderToStaticMarkup(<RichText text={text}/>);
  return root;
}

it("renders Markdown, TeX fractions, and native MathML, preserving code and currency",()=>{
  const root=render("**Half** is $\\frac{1}{2}$. Also <math><mn>3</mn></math>. Write `$x$`. Pay $20 or $30.");
  expect(root.querySelector("strong")?.textContent).toBe("Half");
  expect(root.querySelector("mfrac")?.namespaceURI).toBe("http://www.w3.org/1998/Math/MathML");
  expect(root.querySelectorAll("math")).toHaveLength(2);
  expect(root.querySelector("code")?.textContent).toBe("$x$");
  expect(root.textContent).toContain("Pay $20 or $30.");
});
it("supports display math and removes active imported markup",()=>{
  const root=render('$$x^2$$\n\n<img src="invalid" onerror="alert(1)"><script>alert(1)</script>');
  expect(root.querySelector('math[display="block"] msup')).toBeTruthy();
  expect(root.querySelector("img,script,[onerror]")).toBeNull();
});
