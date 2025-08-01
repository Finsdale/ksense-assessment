"use client";
import { useState, useEffect } from "react";

export default function Home() {
  const [patients, setPatients] = useState<any[]>([]);
  const [dataIssues, setDataIssues] = useState<any[]>([]);
  const [highRiskPatients, setHighRiskPatients] = useState<any[]>([]);
  const [feverPatients, setFeverPatients] = useState<any[]>([]);
  const MAX_RETRIES = 4;
  const BASE_MS_DELAY = 1000;

  useEffect(() => {
    let count = 1, retryCount = 0;
    const getPatients = async () => {
      try {
        const response = await fetch(
          `https://assessment.ksensetech.com/api/patients?page=${count}&limit=20`,
          {
            headers: {
              "x-api-key": process.env.NEXT_PUBLIC_KSENSE_ASSESSMENT_API_KEY,
            },
          }
        );
        if(!response.ok){
          throw new Error(`Error fetching data! Status: ${response.status}`)
        }
        const results = await response.json();
        if(results.data === undefined){
          throw new Error(`Data Malformed!`)
        }
        let patientData = determineAllRisk(results.data);
        setPatients((prevPatients) => [...prevPatients, ...patientData]);
        count++;
        if (results.pagination?.hasNext) {
          setTimeout(() => getPatients(), 1000);
        }
      } catch (error: any) {
        if(retryCount < MAX_RETRIES){
          retryCount++
          console.log(error);
          console.log(`Retrying API call. Retry Number: ${retryCount}`);
          setTimeout(() => getPatients(), BASE_MS_DELAY * Math.pow(2, retryCount))
        }else {
          console.error('Max retries reached. API call failed:', error);
        }
      }
    };
    getPatients();
  }, []);

  function determineAllRisk(data: any){
    return data.map((patient: any) => {
      const ageRisk = getAgeRisk(patient);
      const bloodPressureRisk = getBloodPressureRisk(patient);
      const temperatureRisk = getTemperatureRisk(patient);
      const totalRisk = ageRisk + bloodPressureRisk + temperatureRisk;
      if(totalRisk > 3){
        setHighRiskPatients(prevPatients => [...prevPatients, patient.patient_id]);
      }
        return {
          patient_id: patient.patient_id,
          age: patient.age,
          age_risk: ageRisk,
          blood_pressure: patient.blood_pressure,
          blood_pressure_risk: bloodPressureRisk,
          temperature: patient.temperature,
          temperature_risk: temperatureRisk,
          total_risk: totalRisk
        }
    });
  }

  function getAgeRisk(patient: any){
    let result = 0;
    if(!patient.age){
      addToDataIssues(patient.patient_id);
    }else{
      if(!(!isNaN(patient.age) && !isNaN(parseInt(patient.age)))){
        addToDataIssues(patient.patient_id);
      }else if(patient.age > 65){
        result = 2;
      }else if(patient.age > 39){
        result = 1;
      }
    }
    return result;
  }

  function getBloodPressureRisk(patient: any){
    let result = 0;
    if(!patient.blood_pressure){
      addToDataIssues(patient.patient_id);
    }
    else {
      const [systolic, diastolic] = patient.blood_pressure.split('/');
      if(!isNumeric(systolic) || !isNumeric(diastolic)){
        addToDataIssues(patient.patient_id);
      }
      else if(systolic > 139 || diastolic > 89 ){
        result = 3;
      }else if(systolic > 129 || diastolic > 79){
        result = 2;
      }else if (systolic > 119){
        result = 1;
      }
    }
    return result;
  }

  function getTemperatureRisk(patient: any){
    let result = 0;
    if(!patient.temperature){
      addToDataIssues(patient.patient_id);
    }else {
      if(!isNumeric(patient.temperature)){
        addToDataIssues(patient.patient_id);
      } else if(patient.temperature >= 101){
        setFeverPatients(prevPatients => [...prevPatients, patient.patient_id]);
        result = 2;
      } else if(patient.temperature >= 99.6){
        result = 1;
      }
    }
    return result;
  }

  function isNumeric(value: any){
    return !isNaN(value) && !isNaN(parseFloat(value));
  }

  function addToDataIssues(patientID: string){
    if(!dataIssues.find( id => id == patientID)){
      setDataIssues(prevDataIssues => [...prevDataIssues, patientID]);
    }
  }

  const patientDisplay = patients.map((patient) => {
    return (
      <div key={patient.patient_id}>
        {patient.patient_id} {patient.blood_pressure} {patient.blood_pressure_risk} {patient.temperature}{" "}
        {patient.temperature_risk} {patient.age} {patient.age_risk} {patient.total_risk}
      </div>
    );
  });

  const highRiskPatientDisplay = highRiskPatients.map((patientId)=>{
    return <span key={patientId}>{patientId}</span>
  });

  const feverPatientDisplay = feverPatients.map((patientId)=>{
    return <span key={patientId}>{patientId}</span>
  });

  const dataIssuesDisplay = dataIssues.map((patientId)=>{
    return <span key={patientId}>{patientId}</span>
  });

  return (
    <>
      <h1>Patient Risk Assessment</h1>
      <hr />
      {patientDisplay}
      <hr />
      <div>
        <p>
          High-Risk Patients: {highRiskPatientDisplay}
        </p>
        <p>
          Fever Patients: {feverPatientDisplay}
        </p>
        <p>
          Data Issues: {dataIssuesDisplay}
        </p>
      </div>
    </>
  );
}
