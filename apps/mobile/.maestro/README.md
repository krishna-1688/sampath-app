# Maestro happy paths (M14.5, ARCHITECTURE §2)

Run on the preview build on a real phone or emulator (Maestro CLI installed, phone on USB with adb):

    maestro test -e PHONE=<customer test number> -e OTP=<its code> order.yaml
    maestro test -e PHONE=<customer test number> -e OTP=<its code> list.yaml
    maestro test -e PHONE=<rider test number>    -e OTP=<its code> rider.yaml

Numbers and codes are passed in, never written here. The flows use the English texts (they pick English on the
language screen), so a change to `packages/shared/src/i18n/en.json` may need the same change here.
`list.yaml` needs one photo on the phone: it adds `list-sample.jpg` to the gallery with `addMedia`.
