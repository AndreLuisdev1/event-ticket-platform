import io
import unittest
from unittest.mock import patch

import check_deploy


class Response(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *args):
        self.close()


class DeploymentChecks(unittest.TestCase):
    def test_both_services_must_match(self):
        revision = "a" * 40
        api = ('{"status":"ok","revision":"' + revision + '"}').encode()
        page = ('<meta name="cinepass-revision" content="' + revision + '">').encode()
        with patch.object(check_deploy, "urlopen", side_effect=[Response(api), Response(page)]):
            self.assertIsNone(check_deploy.check(revision))
        with patch.object(check_deploy, "urlopen", side_effect=[Response(api), Response(page)]):
            self.assertEqual(check_deploy.check("b" * 40), "API ainda não está na revisão esperada")
        with patch.object(check_deploy, "urlopen", side_effect=[Response(api), Response(b'<html></html>')]):
            self.assertEqual(check_deploy.check(revision), "Frontend ainda não está na revisão esperada")

    def test_network_errors_do_not_report_success(self):
        with patch.object(check_deploy, "urlopen", side_effect=OSError("private detail")):
            self.assertEqual(check_deploy.check("a" * 40), "Serviço indisponível ou resposta inválida")


if __name__ == "__main__":
    unittest.main()
