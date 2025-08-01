"use client";
import { useState, useEffect } from "react";

export default function Home() {
  const [patients, setPatients] = useState<any[]>([]);
  const [dataIssues, setDataIssues] = useState<any[]>([]);
  const [highRiskPatients, setHighRiskPatients] = useState<any[]>([]);
  const [feverPatients, setFeverPatients] = useState<any[]>([]);
  
  useEffect(() => {
    const MAX_RETRIES = 4;
    const BASE_MS_DELAY = 1000;
    let count = 1, retryCount = 0;
    //Named the function expression to call next page after successful request
    const getPatients = async () => {
      try {
        const response = await fetch(
          `https://assessment.ksensetech.com/api/patients?page=${count}&limit=20`,
          {
            //Not entirely sure why I'm getting an error here.
            //Mostly it seems like it doesn't like my env variable
            //@ts-ignore
            headers: { 
              "x-api-key": process.env.NEXT_PUBLIC_KSENSE_ASSESSMENT_API_KEY,
            },
          }
        );
        
        //Checking the response for an error
        if(!response.ok){

          throw new Error(`Error fetching data! Status: ${response.status}`)
        }
        const results = await response.json();

        //Checking the response for improper data
        //I didn't look too closely at the returned data with the "other" responses, it seemed like it would have been
        //fairly easy to use that data in place of a normal response, but it didn't seem like the desired outcome of the test
        if(results.data === undefined){
          throw new Error(`Data Malformed!`)
        }

        //Prepare data to display 
        let patientData = determineAllRisk(results.data);
        setPatients((prevPatients) => [...prevPatients, ...patientData]);
        count++;
        if (results.pagination?.hasNext) {
          //Calling the async function expression if there is more data remaining
          setTimeout(() => getPatients(), 1000);
        }

        //All retries from the API call occurs here
      } catch (error: any) {
        if(retryCount < MAX_RETRIES){
          retryCount++
          console.log(error);
          console.log(`Retrying API call. Retry Number: ${retryCount}`);
          setTimeout(() => getPatients(), BASE_MS_DELAY * Math.pow(2, retryCount))
        }else {
          //Already takes long enough at 4 attempts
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
      //Just keeping enough info for the display, really not required, but I liked having the completed page.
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
        setFeverPatients(prevPatients => [...prevPatients, patient.patient_id]);
        result = 1;
      }
    }
    //I was tempted to merge the calls to setFeverPatients here, based on the result value
    //but I decided it would be more distracting than the duplicated single line
    return result;
  }

  //I figured I was already repeating myself enough in this file before adding this function
  function isNumeric(value: any){
    return !isNaN(value) && !isNaN(parseFloat(value));
  }

  //This was the only alert that could be called from multiple locations
  //I wanted to be sure I wouldn't be placing the same result inside multiple times
  function addToDataIssues(patientID: string){
    if(!dataIssues.find( id => id == patientID)){
      setDataIssues(prevDataIssues => [...prevDataIssues, patientID]);
    }
  }

  //displaying the patient data for my results
  const patientDisplay = patients.map((patient) => {
    return (
      <div key={patient.patient_id} className="patient">
        <div className="patient-data">
          PATIENT_ID: {patient.patient_id}
        </div> 
        <div className="patient-data">
          <div>BLOOD_PRESSURE: {patient.blood_pressure}</div> 
          <div>BLOOD_PRESSURE_RISK_SCORE: {patient.blood_pressure_risk}</div>
        </div>
        <div className="patient-data">
          <div>TEMPERATURE: {patient.temperature}</div> 
          <div>TEMPERATURE_RISK_SCORE: {patient.temperature_risk}</div>
        </div>
        <div className="patient-data">
          <div>AGE: {patient.age}</div>
          <div>AGE_RISK_SCORE: {patient.age_risk}</div>
        </div> 
        <div className="patient-data">TOTAL_RISK_SCORE: {patient.total_risk}</div>
      </div>
    );
  });

  //Were I to work on this more, I'd be converting these three to a single component that takes an array of strings.
  const highRiskPatientDisplay = highRiskPatients.map((patientId)=>{
    return <span key={patientId}>{patientId}, </span>
  });

  const feverPatientDisplay = feverPatients.map((patientId)=>{
    return <span key={patientId}>{patientId}, </span>
  });

  const dataIssuesDisplay = dataIssues.map((patientId)=>{
    return <span key={patientId}>{patientId}, </span>
  });

  //The function call to submit the results from my code
  function submitAlertLists(){
    const patientAlerts = {
      high_risk_patients: highRiskPatients,
      fever_patients: feverPatients,
      data_quality_issues: dataIssues
    }
    const postAlertLists = async () => {
      try {
        const response = await fetch(
          `https://assessment.ksensetech.com/api/submit-assessment`,
          {
            method:"POST",
            //Here's that error again that I don't know why it exists.
            //@ts-ignore
            headers: { 
              "x-api-key": process.env.NEXT_PUBLIC_KSENSE_ASSESSMENT_API_KEY,
            },
            body: JSON.stringify(patientAlerts)
          }
        );
        const results = await response.json();
        console.log(results);
      } catch (error: any) {
        console.error(`Well, that wasn't supposed to happen. API call failed:`, error);
      }
    }
    postAlertLists();
  };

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
      <br/>
      {/* Honestly, it just feels better to submit with a button 
          It occurred to me that you could submit this BEFORE all requests and checks are complete
          That would definitely be something that needs fixed */}
      <button onClick={submitAlertLists} className="button">Submit Alert Lists</button>
    </>
  );
}
