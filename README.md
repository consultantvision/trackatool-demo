# TrackATool Customer Portal demo

A clickable demo of a customer portal for tracking surgical instrument repairs and servicing.

Open it at <https://consultantvision.github.io/trackatool-demo/>.

## Everything here is made up

The hospitals, people, instruments, serial numbers, job numbers and prices are invented for the demo. It is not connected to any real system, and it sends nothing anywhere. Changes you make last until you close the browser tab, or until you choose "Start again".

## How to use it

Choose a person on the first screen to sign in as them. Each one shows what a different role can see and do: a department requester, a site administrator, a group head-office user, an independent hospital, and an account manager acting for a customer.

To open straight into one person's view, add `?user=` to the address, for example `?user=u2#/quotes/61873`.

## What is simulated

Sign-in, document downloads, courier tracking, camera scanning, file uploads and emails are simulated. Each shows a message saying what the live portal would do.

## Files

Plain HTML, CSS and JavaScript. No build step, no server and no network calls.

```text
index.html   page shell and script order
css/         styles
js/          made-up data, scope rules, and one file per group of pages
```
