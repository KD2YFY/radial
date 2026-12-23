import unittest

from radial.parser import ParseError, parse


class ParserTest(unittest.TestCase):
    def near(self, a, b, places=3):
        self.assertAlmostEqual(a, b, places)

    def test_plain_position(self):
        p = parse("N0CALL-9>APDR16,WIDE1-1,qAR,N0GATE:=4903.50N/07201.75W>088/036/A=001234hello")
        self.near(p.lat, 49.05833)
        self.near(p.lon, -72.02917)
        self.assertEqual((p.symbol, p.course, p.comment), ("/>", 88, "hello"))
        self.near(p.speed, 66.672)
        self.near(p.altitude, 376.12, 1)
        self.assertEqual((p.device, p.igate, p.rf), ("APRSdroid", "N0GATE", True))

    def test_timestamp_and_ambiguity(self):
        p = parse("N0CALL>APRS,TCPIP*,qAC,T2TEST:@092345z4903.  N/07201.  W-")
        self.assertEqual(p.ambiguity, 2)
        self.near(p.lat, 49 + 3.5 / 60)
        self.assertFalse(p.rf)

    def test_compressed(self):
        # Example from the protocol reference, chapter 9.
        p = parse("N0CALL>APRS:=/5L!!<*e7>7P[")
        self.near(p.lat, 49.5)
        self.near(p.lon, -72.75)
        self.assertEqual((p.symbol, p.course), ("/>", 88))
        self.near(p.speed, 36.2 * 1.852, 0)

    def test_compressed_range(self):
        p = parse("N0CALL>APRS:=/5L!!<*e7>{?!")
        self.near(p.range_km, 20.13 * 1.609, 0)

    def test_mic_e(self):
        # Destination S32U6T is the reference's 33 25.64 N, 100 deg offset off/on.
        p = parse('N0CALL>S32U6T,qAR,X:`(_fn"Oj/`"4T}hello_%')
        self.near(p.lat, 33 + 25.64 / 60)
        self.near(p.lon, -(12 + 7.74 / 60))
        self.assertEqual((p.symbol, p.course), ("/j", 251))
        self.near(p.speed, 20 * 1.852)
        self.near(p.altitude, 61, 0)
        self.assertEqual((p.device, p.comment), ("Yaesu FTM-400DR", "hello"))
        self.assertEqual(p.mice, "Returning")

    def test_object_and_kill(self):
        p = parse("N0CALL>APRS:;LEADER   *092345z4903.50N/07201.75W>")
        self.assertEqual((p.kind, p.name, p.src), ("object", "LEADER", "N0CALL"))
        self.assertFalse(parse("N0CALL>APRS:;LEADER   _092345z4903.50N/07201.75W>").alive)

    def test_item(self):
        p = parse("N0CALL>APRS:)AID #2!4903.50N/07201.75WA")
        self.assertEqual((p.kind, p.name, p.symbol), ("item", "AID #2", "/A"))

    def test_weather(self):
        p = parse("N0CALL>APRS:!4903.50N/07201.75W_220/004g005t077r000p010P...h50b09900wRSW")
        self.assertEqual(p.weather["wind_dir"], 220)
        self.near(p.weather["temp"], 25)
        self.near(p.weather["pressure"], 990)
        self.near(p.weather["rain_24h"], 2.54)
        self.assertNotIn("rain_day", p.weather)
        self.assertEqual(p.comment, "wRSW")

    def test_positionless_weather(self):
        p = parse("N0CALL>APRS:_10090556c220s004g005t-07h00b09900")
        self.assertEqual((p.kind, p.weather["humidity"]), ("weather", 100))
        self.near(p.weather["temp"], -21.667)
        self.assertIsNone(p.lat)

    def test_dao(self):
        p = parse("N0CALL>APRS:!4903.50N/07201.75W>!W25!")
        self.near(p.lat, 49 + 3.502 / 60, 6)
        self.near(p.lon, -(72 + 1.755 / 60), 6)
        self.assertEqual(p.comment, "")

    def test_phg(self):
        p = parse("N0CALL>APRS:!4903.50N/07201.75W#PHG5132")
        self.assertEqual((p.phg["watts"], p.phg["gain"], p.phg["dir"]), (25, 3, "E"))

    def test_third_party(self):
        p = parse("GATE>APRS,qAR,OTHER:}N0CALL>APRS,TCPIP,GATE*:!4903.50N/07201.75W-")
        self.assertEqual((p.src, p.rf), ("N0CALL", False))

    def test_utf8_comment(self):
        line = "N0CALL>APRS:!4903.50N/07201.75W-Zürich 73".encode().decode("latin-1")
        self.assertEqual(parse(line).comment, "Zürich 73")

    def test_rejects(self):
        for bad in ("", "garbage", "A>B:", "A>B:!xxxx", "A>B:!0000.00N/00000.00E-",
                    "A>B:!9959.00N/07201.75W-", "A>B:`ab", "A>B:;short"):
            with self.assertRaises(ParseError, msg=bad):
                parse(bad)


if __name__ == "__main__":
    unittest.main()
