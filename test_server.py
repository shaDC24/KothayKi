import sqlite3
import unittest
from datetime import date, timedelta
from unittest.mock import patch

import server


class CampusTest(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        server.init(self.db)
        self.start = date.fromisoformat(server.today())
        self.change = dict(a='104', b='105', source='Admin text', start=server.today(),
                           end=(self.start+timedelta(days=2)).isoformat())

    def publish(self,**kwargs):
        with self.db:
            server.approve(self.db, self.change | kwargs)

    def test_preview(self):
        bn=server.preview('রেজিস্ট্রার ১০৫ কক্ষে, ১২/০৩/২০২৭ থেকে ১৫/০৩/২০২৭।'.encode())
        self.assertEqual(bn['rooms'],['104','105'])
        self.assertEqual(bn['dates'],['2027-03-12','2027-03-15'])
        english=server.preview(b'Accounts and Library swap rooms 103 and 102 on 2027-02-03.')
        self.assertEqual(english['rooms'],['103','102'])
        self.assertEqual(english['dates'],[])
        self.assertFalse(server.state(self.db)['notices'])

    def test_ambiguous(self):
        self.assertFalse(server.preview(b'101, 102, 103')['rooms'])
        self.assertFalse(server.preview(b'Registrar 1105')['rooms'])
        with self.assertRaises(ValueError):
            server.preview(b' ')

    def test_calendar(self):
        self.publish()
        self.assertNotIn('source',server.state(self.db)['notices'][0])
        self.assertEqual(len(server.state(self.db,True)['notices']),1)
        for diff,count in [(-1,0),(0,1),(2,1),(3,0)]:
            with patch('server.today',return_value=(self.start+timedelta(days=diff)).isoformat()):
                self.assertEqual(len(server.state(self.db)['notices']),count)

    def test_collision(self):
        self.publish()
        self.publish(a='102',b='103')
        for args in [dict(a='102'),dict(a='105',b='103'),dict(a='104',b='104'),dict(a='gate'),dict(start=self.change['end'])]:
            with self.assertRaises(ValueError):
                self.publish(**args)
        self.assertEqual(len(server.state(self.db)['notices']),2)


if __name__=='__main__':
    unittest.main()
