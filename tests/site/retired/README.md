# Retired tests

`homeclock.py` and `weather.py` tested the clock, availability line and weather on the old homepage.
The homepage is now the desktop (src/components/desktop): its menu-bar clock is tested in
`tests/site/desktop.py` ("Clock", "Clock is live"). Weather in the menu bar is an open design decision;
if it is approved, its checks move into desktop.py. Kept here for reference; not part of any run.
