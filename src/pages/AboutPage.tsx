import { LabelCheck } from '../components/Ingredients'
import { href } from '../lib/router'

export function AboutPage() {
  return (
    <article className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
      <h1 className="font-display text-4xl leading-tight font-bold tracking-[-0.03em] sm:text-5xl">Why palmfree exists</h1>
      <div className="mt-6 space-y-4 text-lg">
        <p>
          Palm oil is a cheap filler that turns up in everything from chocolate and biscuits to shampoo and washing-up liquid.
          It lowers the quality of the food we eat, and clearing land for plantations is destroying rainforest habitat.
        </p>
        <p>
          palmfree lists products sold in UK shops that are made without it, so you can find a better choice in the aisle
          you’re standing in.
        </p>
      </div>

      <h2 className="mt-10 font-display text-2xl font-semibold">What counts as palm-oil-free</h2>
      <p className="mt-3">
        No palm oil of any kind. That includes palm kernel oil, palm derivatives, and palm oil labelled “sustainable” or
        RSPO-certified: certified plantations still replace habitat.
      </p>
      <p className="mt-3">
        Some ingredients are often made from palm but don’t say so, such as “vegetable fat”. Products with these are listed
        with a caution note so you can decide for yourself.
      </p>
      <div className="mt-4">
        <LabelCheck />
      </div>

      <h2 className="mt-10 font-display text-2xl font-semibold">How entries are checked</h2>
      <p className="mt-3">
        Anyone can add a product with a photo of its ingredients list. Each one is read and checked before it appears here.
        Recipes change, so if something you find here now contains palm oil, use “Report a problem” on its page.
      </p>

      <h2 className="mt-10 font-display text-2xl font-semibold">Privacy</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5">
        <li>You don’t need an account to add a product.</li>
        <li>Your name is only shown if you tick “Show my name”.</li>
        <li>An email address, if you give one, is only used to tell you your product is live, then deleted.</li>
        <li>Photos are shrunk and have location data removed on your phone before they’re sent.</li>
        <li>Photos of products that aren’t approved are deleted after 30 days.</li>
        <li>If you send a message with your email address, it’s only used to reply and is deleted after 90 days.</li>
      </ul>

      <h2 className="mt-10 font-display text-2xl font-semibold">Get in touch</h2>
      <p className="mt-3">
        Something not working, or an idea to make palmfree better?{' '}
        <a className="underline" href={href('/contact')}>
          Send a message
        </a>
        .
      </p>

      <a href={href('/submit')} className="btn-primary mt-10">
        Add a product
      </a>
    </article>
  )
}
