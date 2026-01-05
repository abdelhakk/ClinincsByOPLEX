-- MySQL dump 10.13  Distrib 8.4.4, for Linux (x86_64)
--
-- Host: localhost    Database: db
-- ------------------------------------------------------
-- Server version	8.4.4

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `appointments`
--

DROP TABLE IF EXISTS `appointments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `appointments` (
  `id` tinyint DEFAULT NULL,
  `doctor_id` tinyint DEFAULT NULL,
  `patient_id` tinyint DEFAULT NULL,
  `appointment_datetime` varchar(0) DEFAULT NULL,
  `status` varchar(9) DEFAULT NULL,
  `notes` varchar(12) DEFAULT NULL,
  `created_at` varchar(0) DEFAULT NULL,
  `updated_at` varchar(0) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci ROW_FORMAT=DYNAMIC;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `appointments`
--

LOCK TABLES `appointments` WRITE;
/*!40000 ALTER TABLE `appointments` DISABLE KEYS */;
INSERT INTO `appointments` VALUES (1,1,1,'','completed','Visit normal','',''),(2,1,2,'','scheduled','','',''),(3,3,3,'','completed','C\'est fait','',''),(4,2,4,'','scheduled','Mrid f rass','',''),(5,3,2,'','scheduled','','','');
/*!40000 ALTER TABLE `appointments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `clinics`
--

DROP TABLE IF EXISTS `clinics`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `clinics` (
  `id` tinyint DEFAULT NULL,
  `name` varchar(31) DEFAULT NULL,
  `address` varchar(56) DEFAULT NULL,
  `phone` bigint DEFAULT NULL,
  `created_at` varchar(0) DEFAULT NULL,
  `logo` varchar(33) DEFAULT NULL,
  `email` varchar(14) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci ROW_FORMAT=DYNAMIC;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `clinics`
--

LOCK TABLES `clinics` WRITE;
/*!40000 ALTER TABLE `clinics` DISABLE KEYS */;
INSERT INTO `clinics` VALUES (1,'Clinic Iris','Bloc A1, Rés. Iris plage, Ave Mohammed VI, Tangier 90000',688834566,'','/uploads/clinic-1767551279660.png','ci@clinics.ma'),(2,'International Clinic of Tangier','Place du Maghreb Arabe, Tangier 90000',539309090,'','/uploads/clinic-1767551271547.png','ict@clincs.ma'),(3,'Clinical Riad Marshan','18 RUE HASNOUNA HAY, Av. Ibn Hazm, Tanger 90000',522456677,'','/uploads/clinic-1767551261425.png','crl@clinics.ma');
/*!40000 ALTER TABLE `clinics` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `consultations`
--

DROP TABLE IF EXISTS `consultations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `consultations` (
  `id` tinyint DEFAULT NULL,
  `appointment_id` tinyint DEFAULT NULL,
  `diagnosis` varchar(30) DEFAULT NULL,
  `treatment` varchar(9) DEFAULT NULL,
  `price` decimal(4,1) DEFAULT NULL,
  `created_at` varchar(0) DEFAULT NULL,
  `updated_at` varchar(0) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci ROW_FORMAT=DYNAMIC;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `consultations`
--

LOCK TABLES `consultations` WRITE;
/*!40000 ALTER TABLE `consultations` DISABLE KEYS */;
INSERT INTO `consultations` VALUES (1,1,'','',300.0,'',''),(2,3,'tout est bon','c\'est bon',300.0,'',''),(3,4,'Everything is good for Zakaria','Good',400.0,'','');
/*!40000 ALTER TABLE `consultations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `doctors`
--

DROP TABLE IF EXISTS `doctors`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `doctors` (
  `id` tinyint DEFAULT NULL,
  `first_name` varchar(4) DEFAULT NULL,
  `last_name` varchar(7) DEFAULT NULL,
  `phone` bigint DEFAULT NULL,
  `email` varchar(20) DEFAULT NULL,
  `specialty` varchar(16) DEFAULT NULL,
  `user_id` tinyint DEFAULT NULL,
  `created_at` varchar(0) DEFAULT NULL,
  `updated_at` varchar(0) DEFAULT NULL,
  `clinic_id` tinyint DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci ROW_FORMAT=DYNAMIC;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `doctors`
--

LOCK TABLES `doctors` WRITE;
/*!40000 ALTER TABLE `doctors` DISABLE KEYS */;
INSERT INTO `doctors` VALUES (2,'Aziz','Berrada',677885544,'a.berrada@clinics.ma','General Medicine',4,'','',2),(3,'Adil','Tazi',677543455,'a.tazi@clinics.ma','dentist',5,'','',1);
/*!40000 ALTER TABLE `doctors` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `patients`
--

DROP TABLE IF EXISTS `patients`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `patients` (
  `id` tinyint DEFAULT NULL,
  `cin` varchar(8) DEFAULT NULL,
  `first_name` varchar(8) DEFAULT NULL,
  `last_name` varchar(6) DEFAULT NULL,
  `phone` bigint DEFAULT NULL,
  `email` varchar(26) DEFAULT NULL,
  `date_of_birth` varchar(0) DEFAULT NULL,
  `address` varchar(38) DEFAULT NULL,
  `created_at` varchar(0) DEFAULT NULL,
  `updated_at` varchar(0) DEFAULT NULL,
  `clinic_id` tinyint DEFAULT NULL,
  `cnss_number` varchar(10) DEFAULT NULL,
  `amo_number` varchar(0) DEFAULT NULL,
  `insurance_type` varchar(4) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci ROW_FORMAT=DYNAMIC;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `patients`
--

LOCK TABLES `patients` WRITE;
/*!40000 ALTER TABLE `patients` DISABLE KEYS */;
INSERT INTO `patients` VALUES (1,'KB176544','ABDELHAK','LABIB',688835675,'abdelhakklabib672@yahoo.ma','','HAY BENKIRANE RUE 40 NO 14 TANGER','','',3,'','',''),(2,'KB566787','OPLEX','LALAL',677543433,'abdel@yahoo.com','','hay lmouzar no 12 Tanger','','',1,'','',''),(3,'KB566766','Salah','Attar',672244561,'','','Tanger','','',1,'','',''),(4,'KB176755','ZAKARIA','KHATIB',674455678,'zkhatib@nototon.ma','','Hay Boukhalef 20 Irfane 2 No 12 TANGER','','',2,'1236787999','','CNSS');
/*!40000 ALTER TABLE `patients` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payments`
--

DROP TABLE IF EXISTS `payments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payments` (
  `id` tinyint DEFAULT NULL,
  `consultation_id` tinyint DEFAULT NULL,
  `amount` decimal(4,1) DEFAULT NULL,
  `payment_method` varchar(4) DEFAULT NULL,
  `payment_date` varchar(0) DEFAULT NULL,
  `notes` varchar(22) DEFAULT NULL,
  `created_at` varchar(0) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci ROW_FORMAT=DYNAMIC;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payments`
--

LOCK TABLES `payments` WRITE;
/*!40000 ALTER TABLE `payments` DISABLE KEYS */;
INSERT INTO `payments` VALUES (1,1,300.0,'cash','','',''),(2,2,300.0,'cash','','',''),(3,3,400.0,'cash','','Merci pour votre visit','');
/*!40000 ALTER TABLE `payments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sqlite_sequence`
--

DROP TABLE IF EXISTS `sqlite_sequence`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sqlite_sequence` (
  `name` varchar(13) DEFAULT NULL,
  `seq` tinyint DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci ROW_FORMAT=DYNAMIC;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sqlite_sequence`
--

LOCK TABLES `sqlite_sequence` WRITE;
/*!40000 ALTER TABLE `sqlite_sequence` DISABLE KEYS */;
INSERT INTO `sqlite_sequence` VALUES ('patients',4),('doctors',3),('appointments',5),('consultations',3),('payments',3),('clinics',3),('users',6);
/*!40000 ALTER TABLE `sqlite_sequence` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` tinyint DEFAULT NULL,
  `username` varchar(12) DEFAULT NULL,
  `email` varchar(23) DEFAULT NULL,
  `password` varchar(60) DEFAULT NULL,
  `role` varchar(12) DEFAULT NULL,
  `clinic_id` varchar(1) DEFAULT NULL,
  `photo` varchar(31) DEFAULT NULL,
  `created_at` varchar(0) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci ROW_FORMAT=DYNAMIC;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'admin','admin@clinics.ma','$2a$10$OrzWWAh7GGrqy6UYuOTBM.9jwx/VPVaGQXGUaNpq4DdOxvY1DpvHG','SUPER_ADMIN','','/uploads/user-1767550846452.png',''),(2,'doctor','doctor@clinics.ma','$2a$10$JGHpTCtjyDyLH31qCPjlIe4Uo6Y.FOOn0eQXEvV9gIT.kQQiF.0N6','DOCTOR','','',''),(3,'receptionist','receptionist@clinics.ma','$2a$10$S7ZXpU6g7X5LrxPEb/hhZuzuD6LfvCaequqDzy6rExqRAcFi23lZy','RECEPTIONIST','1','',''),(4,'a-berrada','a.berrada@clinics.ma','$2a$10$fHNisWO7XSMTI3YlnXJcbuvl.aRYvrLyHLT1fxSCfQTELWYlZlocG','DOCTOR','2','',''),(5,'a-tazi','a-tazi@doctor.local','$2a$10$KW2Zfy5oCYYIeFrEMSLnBeWQ9J0aIiQEuCx1aYkIM3R2GH2x49EAW','DOCTOR','1','',''),(6,'a-alaoui','amina.alaoui@clinics.ma','$2a$10$shRn8QcHeKTMeVHlrpg4p.g/U4HJEqPRNOHbJJOM7ttQIqR.H9yfa','RECEPTIONIST','2','','');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2025-04-11 13:29:59
