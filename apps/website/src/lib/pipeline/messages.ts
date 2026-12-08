export function onboardingInvite(input: { business: string; market: string; month: string; spot: string; url: string }) {
  return {
    subject: `Onboarding for ${input.market} · ${input.month}`,
    html: `<p>The $50 deposit for ${input.business} is confirmed. Spot ${input.spot} and the category stay held.</p><p>Finish onboarding so we can make three ads at the print size of that slot.</p><p><a href="${input.url}">Open the onboarding form</a></p>`,
  };
}

export function onboardingReceived(input: { business: string; market: string; url: string }) {
  return {
    subject: `Onboarding received · ${input.business}`,
    html: `<p>We have the details for ${input.business} on ${input.market}. The slot and category stay held.</p><p><a href="${input.url}">Review it in the portal</a></p>`,
  };
}

export function creativesReady(input: { business: string; url: string }) {
  return {
    subject: `Three ads are ready · ${input.business}`,
    html: `<p>Three versions are ready at the print size of the slot. Pick one, or write what you want changed. Edits stay on the revision list.</p><p><a href="${input.url}">Choose an ad</a></p>`,
  };
}

export function revisionReceived(input: { business: string; note: string; url: string }) {
  return {
    subject: `Revision received · ${input.business}`,
    html: `<p>We logged this note:</p><p>${input.note}</p><p>Updated versions are in the portal.</p><p><a href="${input.url}">Review the ads</a></p>`,
  };
}

export function placementApproved(input: { business: string; market: string; month: string; spot: string; version: number }) {
  return {
    subject: `${input.business} is on the ${input.month} ${input.market}`,
    html: `<p>Version ${input.version} is approved and placed on spot ${input.spot} of the ${input.month} ${input.market} postcard, including the print proof.</p>`,
  };
}

export function socialPackageEmail(input: { business: string; month: string; platforms: string; schedule: string; downloadUrl: string }) {
  return {
    subject: `Social posts for ${input.month} · ${input.business}`,
    html: `<p>These images match the approved postcard ad. They are only for ${input.platforms}.</p><p>The zip is attached. You can also <a href="${input.downloadUrl}">download it from the portal</a>.</p><pre>${input.schedule}</pre>`,
  };
}
